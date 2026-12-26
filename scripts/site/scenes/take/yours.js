/**
 * The finale. Their premiere.
 *
 * The gold curtains open again, on a tall screen with the visitor's own film on it. The screen is the only light in the room:
 * the floor shines with it and the curtains catch it. He stands next to it with his clapperboard, and claps when it is over.
 */
import { Color, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector4 } from 'three';
import { clamp, mix, smooth } from '../mark.js';
import { drape } from './drape.js';
import { HIT, LONG, theirs } from './film.js';
import { LIGHT } from './relief.js';

const TALL = 3.2; // how many meters of theater there are from the top of the picture to the bottom
const AWAY = 8; // from the camera to the screen
const FLOOR = -1.24;

export default async function yours({ el, canvas, picture, env, renderer, phone, breath, rest, wake }) {
  const stage = /** @type {HTMLElement} */ (el.querySelector('.cx-yours__stage')); const spot = /** @type {HTMLElement} */ (el.querySelector('.cx-yours__screen')); const him = /** @type {any} */ (el.querySelector('.cx-cue'));
  const watch = /** @type {HTMLButtonElement} */ (el.querySelector('[data-watch]')); const keep = /** @type {HTMLButtonElement} */ (el.querySelector('[data-save]')); const field = /** @type {HTMLInputElement} */ (el.querySelector('input')); const say = /** @type {HTMLElement} */ (el.querySelector('[role="status"]'));
  stage.insertBefore(canvas, stage.firstChild);
  const scene = new Scene(); scene.background = new Color(0.0012, 0.001, 0.0009); const camera = new PerspectiveCamera((2 * Math.atan(TALL / 2 / AWAY) * 180) / Math.PI, 1, 0.5, 40); camera.position.z = AWAY;
  const film = theirs({ renderer, picture, env, phone, breath });
  await film.poster(); await breath();

  /* ——— The room ——— */
  const u = { uFilm: { value: null }, uBox: { value: new Vector4(0, 0, 0.5, 0.9) }, uOn: { value: 0 }, uTurn: { value: 0 } };
  const room = (z, body) => { const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec3 vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uFilm; uniform vec4 uBox; uniform float uOn, uTurn; varying vec3 vP; ${LIGHT} vec2 at(vec2 p){ vec2 k = (p - uBox.xy) / uBox.zw * .5 + .5; k.y = mix(k.y, 1. - k.y, uTurn); return k; } vec3 film(vec2 p, float l){ return lin(textureLod(uFilm, clamp(at(p), vec2(.004), vec2(.996)), l).rgb) * uOn; } float off(vec2 p){ vec2 d = abs(p - uBox.xy) - uBox.zw; return length(max(d, vec2(0.))) + min(max(d.x, d.y), 0.); }\n${body}` })); m.position.z = z; m.frustumCulled = false; scene.add(m); return m; };
  const screen = room(0, 'void main(){ float d = off(vP.xy); float px = fwidth(vP.x); vec3 c = textureLod(uFilm, at(vP.xy), 0.).rgb * uOn; float rim = smoothstep(px, -px, d); if (d > .03) discard; gl_FragColor = vec4(mix(vec3(.012, .011, .01) + .05 * smoothstep(.022, .03, d) * film(vP.xy, 12.), c, rim), 1.); }');
  const wall = room(-1.1, `void main(){ float d = max(0., off(vP.xy * ${(AWAY / (AWAY + 1.1)).toFixed(3)})); vec3 c = film(vP.xy, 12.) * (.34 * exp(-d * 2.4) + .09 * exp(-d * .8)); gl_FragColor = vec4(out1(c + vec3(.0014, .0012, .001)), 1.); }`);
  // A black floor with a shine: the film, upside down, softer the further it has to come
  const floor = room(0, `void main(){
  vec3 rd = normalize(vP - vec3(0., 0., ${AWAY.toFixed(1)})); rd.y = -rd.y; float t = -vP.z / rd.z; vec3 q = vP + rd * max(t, 0.); vec2 grain = vec2(hash(floor(vec2(vP.x * 5.5, vP.z * .7))), hash(floor(vP.xz * vec2(160., 14.)))) - .5; float seam = smoothstep(.0, .03, abs(fract(vP.x * 5.5) - .5) * -1. + .5);
  float up = q.y - (uBox.y - uBox.w); float d = off(q.xy); float soft = .012 + max(0., q.y - ${FLOOR.toFixed(2)}) * .06; vec3 m = film(q.xy + grain * vec2(.012, .02), 1.5 + clamp(up * 3.2, 0., 4.5)) * smoothstep(soft, -soft, d) * step(0., t); float fres = .16 + .5 * pow(1. - abs(rd.y), 5.);
  vec3 near = film(q.xy, 12.) * (.5 * exp(-max(0., off(vec2(vP.x, ${FLOOR.toFixed(2)}))) * 1.9 - abs(vP.z - .25) * .9)); vec3 c = m * fres * 1.7 * exp(-up * .5) * (.85 + .3 * grain.x) + near * vec3(1., .86, .7) * (.7 + .5 * grain.y + .3 * grain.x); gl_FragColor = vec4(out1(c * mix(.45, 1., seam) + vec3(.0012, .001, .0009)), 1.); }`);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, FLOOR, 0.9); floor.scale.set(16, 4, 1);
  /* ——— The curtains ——— */
  const sides = [-1, 1].map((s) => { const m = drape(phone ? 5 : 9, { phone, seed: 2.1 + s, film: u }); m.position.z = 0.55; scene.add(m); return m; });
  const top = drape(phone ? 13 : 34, { phone, seed: 5.3, film: u }); top.position.z = 0.8; scene.add(top);
  await breath();

  /* ——— Watching, and saving ——— */
  let W = 1; let H = 1; let X = 1; let left = 0.4; let open = 0; let sway = 0; let glow = 0; let dirty = true; let t = -1; let clapped = false; let saving = false; let gone = false; let asked = false; let here = false; const look = new Vector2(1, 1);
  const tell = (words) => { if (say.textContent !== words) say.textContent = words; };
  const face = () => { watch.textContent = t >= 0 ? 'Stop' : 'Watch my cut'; watch.disabled = saving; };
  /** The title, held: what is on the screen while nothing plays. */
  const idle = () => { t = -1; film.size(look.x, look.y); film.called(field.value); if (film.sets.card) { film.at(1.5); film.at(2.1); } dirty = true; face(); wake(); };
  async function play() {
    if (saving || asked) return; if (t >= 0) { idle(); tell(''); return; }
    asked = true; if (!film.ready) tell('Threading the film.');
    if (phone || stage.getBoundingClientRect().top < -20) stage.scrollIntoView({ block: 'center', behavior: 'smooth' });
    film.called(field.value); try { await film.cut(); } catch (e) { if (window.cxSoft) console.error(e); } asked = false; if (gone) return;
    if (!film.ready) { tell('The film would not load. Please try again in a moment.'); return; }
    film.size(look.x, look.y); t = 0; clapped = false; tell(''); face(); wake();
  }
  async function file() {
    if (saving || asked) return; saving = true; t = -1; face(); keep.setAttribute('aria-busy', 'true'); tell('Cutting your film. Stay on this page.'); let made = null;
    try {
      await film.load(); film.called(field.value); const { save } = await import('./save.js');
      made = film.ready ? await save({ film, renderer, breath, only: window.cxSoft ? window.cxOnly : '', stop: () => gone, tell: (k) => { dirty = true; keep.textContent = `Saving ${Math.round(k * 100)}%`; wake(); } }) : null;
    } catch (e) { if (window.cxSoft) console.error(e); }
    saving = false; if (gone) return; keep.textContent = 'Save my cut'; keep.removeAttribute('aria-busy'); idle();
    if (!made) { tell('It would not save on this browser. Watching it still works.'); return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(made.blob); a.download = `my-cochran-films-cut.${made.kind}`; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    if (window.cxSoft) window.cxSaved = made;
    tell(made.kind === 'jpg' ? 'Saved as a poster. This browser can’t make a film file.' : 'Saved. Look in your downloads.'); him?.cueStage?.pose?.('cheer', 2600); him?.cueStage?.hop?.();
  }
  const typed = () => { if (t < 0 && !saving) { film.called(field.value); idle(); } };
  const enter = (e) => { if (e.key === 'Enter') { e.preventDefault(); play(); } };
  watch.addEventListener('click', play); keep.addEventListener('click', file); field.addEventListener('change', typed); field.addEventListener('keydown', enter);
  watch.disabled = keep.disabled = false;
  // Only one of him at a time. The one further down waits until this one has left
  const close = document.querySelector('.cx-close'); const eye = new IntersectionObserver((rows) => { const r = rows[rows.length - 1]; close?.classList.toggle('is-waiting', r.intersectionRatio > 0.45 && r.boundingClientRect.top > -r.boundingClientRect.height * 0.4); }, { threshold: [0, 0.2, 0.45, 0.7, 1] }); if (him) eye.observe(him);
  // The sets for the film are built once the curtains are open, while the visitor reads, so nothing holds the curtains up
  let started = false; const near = new IntersectionObserver((rows) => { here = rows[rows.length - 1].isIntersecting; wake(); }, { threshold: 0.3 }); near.observe(stage);
  const start = () => { started = true; setTimeout(async () => { if (gone) return; await rest(); if (here) film.load().catch(() => {}); else started = false; }, 350); };

  const act = {
    scene, camera, cap: phone ? 1.7 : 1.5, watch: stage,
    size(w, h, dpr) {
      W = w; H = h; const m = TALL / h; X = (w * m) / 2; camera.aspect = w / h; camera.updateProjectionMatrix();
      const a = stage.getBoundingClientRect(); const b = spot.getBoundingClientRect();
      u.uBox.value.set((b.left - a.left + b.width / 2) * m - X, TALL / 2 - (b.top - a.top + b.height / 2) * m, (b.width * m) / 2, (b.height * m) / 2);
      screen.scale.set(u.uBox.value.z * 2 + 0.1, u.uBox.value.w * 2 + 0.1, 1); screen.position.set(u.uBox.value.x, u.uBox.value.y, 0); wall.scale.set(X * 3, TALL * 1.6, 1);
      left = Math.max(0.2, el.querySelector('.cx-yours__copy h2').getBoundingClientRect().left * m - 0.1) * 0.93;
      look.set(Math.round(clamp(b.width * dpr, 240, 720) / 2) * 2, Math.round(clamp(b.height * dpr, 426, 1280) / 2) * 2); if (!saving) { film.size(look.x, look.y); if (t < 0) idle(); }
      dirty = true;
    },
    tick(dt) {
      const r = stage.getBoundingClientRect(); const near1 = 1 - r.top / innerHeight; let change = dirty;
      // They open as it comes up the screen, and stay open until it has been left behind
      if (r.bottom < 0 || r.top > innerHeight) { if (t < 0) open = 0; } else if (near1 > 0.55 && open < 1 && !act.held) { const was = open; open = Math.min(1, open + dt / 2.1); sway = (open - was) / Math.max(dt, 0.001); change = true; }
      if (open >= 1 && sway > 0.002) { sway *= Math.exp(-dt * 2.6); change = true; }
      if (open >= 1 && here && !started && !film.ready) start();
      const want = smooth(0.35, 0.85, open); if (Math.abs(want - glow) > 0.001) { glow = want; change = true; }
      if (t >= 0) {
        t += dt; if (t >= LONG) { idle(); tell(''); } else { film.at(t); dirty = change = true; if (!clapped && t > HIT - 0.45) { clapped = true; him?.cueStage?.clap?.(); } }
      }
      if (!change) return false;
      const e = open * open * (3 - 2 * open); const out = X * 0.93 + 0.12; const swing = Math.sin(open * 5) * sway * 0.32; 
      sides.forEach((m, i) => { const s = i ? 1 : -1; const gather = phone ? (i ? 0.2 : 0.12) : i ? 0.62 : Math.min(0.62, left + 0.05); m.u.uX.value.set(s * out, s * mix(-0.04, out - gather, e)); m.u.uY.value.set(FLOOR + 0.02, 1.7); m.u.uDeep.value = mix(0.12, phone ? 0.05 : 0.09, e); m.u.uSwing.value = -s * swing; m.u.uLit.value = mix(0.95, 0.36, e); m.u.uPool.value.set(phone ? 0 : X * 0.47, 0.5, phone ? 2.6 : 1.5); /* the words stand where the light ends */ });
      top.u.uX.value.set(-out, out); top.u.uY.value.set(phone ? 1.36 : 1.2, 1.8); top.u.uDeep.value = 0.06; top.u.uLit.value = mix(0.8, 0.2, e); top.u.uPool.value.set(phone ? 0 : X * 0.47, 1.2, phone ? 3 : 2.2);
      u.uOn.value = glow; return true;
    },
    /** The film first, off to the side, and then the room it is shown in. */
    before() { u.uTurn.value = saving ? 1 : 0; /* a file wants it upside down */ if (saving) { u.uFilm.value = film.picture; dirty = false; return; } if (dirty) { film.draw(); u.uFilm.value = film.picture; dirty = false; } },
    /** For the tests. */
    part(k) { open = k; act.held = k < 1; sway = 0; glow = smooth(0.35, 0.85, k); dirty = true; wake(); }, held: false,
    film, get t() { return t; }, get open() { return open; }, get saving() { return saving; }, show(k) { open = 1; glow = 1; t = -1; film.at(k); dirty = true; wake(); },
    off() { gone = true; eye.disconnect(); near.disconnect(); close?.classList.remove('is-waiting'); watch.removeEventListener('click', play); keep.removeEventListener('click', file); field.removeEventListener('change', typed); field.removeEventListener('keydown', enter); film.off(); scene.traverse((o) => { const m = /** @type {any} */ (o); m.geometry?.dispose(); m.material?.dispose(); }); },
  };
  if (window.cxSoft) window.cxYours = act;
  return act;
}
