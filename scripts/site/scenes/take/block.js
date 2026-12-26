/**
 * Shot 2. A film you can hold.
 *
 * Our own promo, all 35 seconds of it, as one solid thing: every frame a thin slice, stacked front to back. A blade of light
 * goes through it and the slice it touches is that moment. In front of the blade the film turns to glass, with only what moved
 * still hanging in it. The blade is the only lamp in the room, so the table and the other films are lit by whatever is showing.
 */
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, Matrix4, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../mark.js';
import { CLIPS } from './clips.js';
import { dolly, fader, shoot, strike, tag } from './gear.js';
import { blade as edge, film, glow, lacquer, sealed, SIZE, stack } from './glass.js';

const AT = (n) => `/assets/take/film/${n}.webp`;
const LONG = SIZE[2];
const SECONDS = 35;
const N = 144;
const TABLE = -0.47;
const RIM = [0.93, 0.58];

export default async function block({ el, stage, hand, picture, phone, breath, wake, renderer, film: cut }) {
  const scene = new Scene(); scene.background = new Color(0x0b0a08).multiplyScalar(0.55);
  const camera = new PerspectiveCamera(37, 1, 0.02, 60);
  const flat = { mips: false };
  const [slices, shape, L, R, T, B] = await Promise.all([...['slices', 'shape'].map((n) => picture(AT(phone ? `${n}-m` : n), { ...flat, flip: false })), ...['left', 'right', 'top', 'bottom'].map((n) => picture(AT(n)))]);
  const { map, mean } = await stack(slices.image, shape.image, phone, breath);
  slices.image.close?.(); shape.image.close?.(); slices.dispose(); shape.dispose();
  [L, R, T, B].forEach((t) => { t.colorSpace = ''; t.anisotropy = 8; });

  const u = {
    uFilm: { value: map }, uL: { value: L }, uR: { value: R }, uT: { value: T }, uB: { value: B }, uSharp: { value: L }, uAt: { value: 0.2 }, uKeen: { value: 0 }, uEye: { value: new Vector3() }, uUp: { value: 1 }, uTable: { value: TABLE },
    uGlow: { value: new Vector3(1, 0.8, 0.5) }, uFrame: { value: new Vector3() }, uSpot: { value: new Vector3() }, uOn: { value: 1 }, uA: { value: new Vector2() }, uB1: { value: new Vector2() }, uN: { value: new Vector2(0, 1) }, uRim: { value: new Vector2(...RIM) },
  };
  /* ——— The film ——— */
  const body = new BoxGeometry(...SIZE); const turn = new Group(); const under = new Group();
  const solid = new Mesh(body, film(u, { steps: phone ? 18 : 36 })); solid.renderOrder = 5; turn.add(solid);
  const mirror = new Mesh(body, film({ ...u, uEye: { value: new Vector3() } }, { steps: phone ? 5 : 10, flip: true })); mirror.renderOrder = -4; under.add(mirror); under.scale.y = -1; under.position.y = TABLE * 2;
  scene.add(turn, under);
  const top = new Mesh(new CylinderGeometry(1.89, 1.93, 0.09, 96).translate(0, TABLE - 0.045, 0), lacquer(u)); top.renderOrder = -6; scene.add(top);
  /* ——— The blade ——— */
  const bar = (w, h, x, y, core, d) => { const g = new BoxGeometry(w, h, d).translate(x, y, 0); g.setAttribute('core', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(core), 1)); return g; };
  const [rx, ry] = RIM; const leg = ry - TABLE; const ring = (t, core, d) => [bar(rx * 2 + t, t, 0, ry, core, d), bar(t, leg, rx, ry - leg / 2, core, d), bar(t, leg, -rx, ry - leg / 2, core, d)];
  const hoop = mergeGeometries(ring(0.013, 1, 0.012)); const knife = new Group(); knife.add(new Mesh(hoop, edge(u)), new Mesh(new PlaneGeometry(rx * 2 + 0.9, ry * 2 + 0.9), glow(u))); knife.children[0].renderOrder = 3; knife.children[1].renderOrder = 6;
  turn.add(knife);
  const below = new Mesh(hoop, edge({ uOn: { value: 0.16 } })); below.renderOrder = -3; under.add(below); // its reflection
  await breath();

  /* ——— The six that are still shut ——— */
  const items = [...el.querySelectorAll('.cx-films > li')].slice(0, 6); const box = new BoxGeometry(1, 0.5625, 0.5); let gone = false;
  const own = (img) => (phone && img?.getAttribute('srcset')?.trim().split(/\s+/)[0]) || img?.getAttribute('src'); // the same file the page itself shows
  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const six = items.map((li, i) => {
    const button = /** @type {HTMLElement | null} */ (li.querySelector('[data-film]')); const name = button?.dataset.title || li.querySelector('h3')?.textContent || '';
    const m = new Mesh(box, sealed(u, null, null)); m.visible = false; scene.add(m);
    return { li, name, m, i, warm: 0, src: own(li.querySelector('img')), clip: CLIPS[button?.dataset.film || ''] || CLIPS[slug(name)] };
  });
  const textures = [];
  await Promise.all(six.map(async (s) => {
    if (!s.src) return;
    const t = await picture(s.src, { width: phone ? 384 : 640 }).catch(() => null); if (!t) return;
    t.colorSpace = ''; textures.push(t); s.m.material.uniforms.uMap.value = t; s.m.visible = true;
    if (s.clip) { const [r, tp] = await Promise.all(['right', 'top'].map((n) => picture(`${s.clip}/${n}.webp`).catch(() => null))); if (r && tp) { [r, tp].forEach((q) => { q.colorSpace = ''; textures.push(q); }); Object.assign(s.m.material.uniforms, { uSide: { value: r }, uTop: { value: tp }, uHas: { value: 1 } }); } }
  }));
  await breath();

  /* ——— The sharp frame, for when the blade stops ——— */
  let keen = null; let asked = -1; let rest = 0; const shelf = new Map();
  function sharpen(i) {
    asked = i; const mine = shelf.get(i) || picture(`/assets/take/film/s/${String(i).padStart(3, '0')}.webp`, { mips: false }).then((t) => { t.colorSpace = ''; renderer.initTexture(t); return t; });
    shelf.set(i, mine); mine.then((t) => { if (gone) return; if (asked === i) { keen = { i, t }; u.uSharp.value = t; u.uKeen.value = 0; wake(); } }).catch(() => shelf.delete(i));
    if (shelf.size > 14) { const [k, old] = shelf.entries().next().value; if (k !== i) { shelf.delete(k); old.then((t) => { if (t !== u.uSharp.value) t.dispose(); }).catch(() => {}); } }
  }

  /* ——— The camera, and the hands ——— */
  const label = tag(stage); const name = tag(stage); const range = /** @type {HTMLInputElement | null} */ (el.querySelector('.cx-knobs [data-knob="time"]')); const spinner = /** @type {HTMLInputElement | null} */ (el.querySelector('.cx-knobs [data-knob="turn"]'));
  let W = 1; let H = 1; let upright = false; let track; let run; let yaw; let back = 1; let shown = NaN; let mine = 0; let took = [0, 0]; let P = null; let over = -1; let t = 0.2; let byKey = 0; let spun = 0; let seats = [];
  const A = new Vector3(); const C = new Vector3(); const M = new Matrix4(); const ray = new Raycaster(); const spot = new Vector2();
  const typed = () => { if (range) { mine = Number(range.value) / SECONDS - run(P ? P.x : 0); byKey = performance.now(); wake(); } };
  const spins = () => { if (spinner) { spun = (Number(spinner.value) * Math.PI) / 180; hand.x = 0; hand.vx = 0; byKey = performance.now(); wake(); } };
  range?.addEventListener('input', typed); spinner?.addEventListener('input', spins);
  const aim = (x, y) => { spot.set(x, y); ray.setFromCamera(spot, camera); };
  /** What is under the hand. The film, or the blade around it, moves the blade. Anything else turns the whole thing. */
  function grab(x, y) { if (!P || P.b < 0.7 || P.b > 2.6 || Math.abs(x) > 1.2) return ''; aim(x, y); return ray.intersectObjects([solid, knife.children[1]], false).length ? 'blade' : ''; }
  function pick(x, y) { if (!P || P.b < 0.7 || P.b > 2.4 || Math.abs(x) > 1.2) return -1; aim(x, y); const hit = ray.intersectObjects([solid, ...six.filter((s) => s.m.visible).map((s) => s.m)], false)[0]; return hit ? six.findIndex((s) => s.m === hit.object) : -1; }
  function play(s) {
    const b = /** @type {HTMLElement | null} */ (s.li.querySelector('[data-film]')); if (b) b.click();
    s.li.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
  /** Along the length of the film, in px on the screen, for one unit of time. */
  const span = new Vector2();
  function measure() { const z = knife.position.z; A.set(0, 0, z + LONG / 10).applyMatrix4(turn.matrixWorld).project(camera); C.set(0, 0, z - LONG / 10).applyMatrix4(turn.matrixWorld).project(camera); span.set((C.x - A.x) * W * 2.5, (A.y - C.y) * H * 2.5); }

  return {
    scene, camera, textures: () => [map, L, R, T, B, ...textures],
    size(w, h, beat) {
      W = w; H = h; camera.aspect = w / h; upright = w / h < 0.9; back = upright ? Math.max(1, 0.4621 / (w / h)) * (w / h > 0.6 ? 0.78 : 1) : Math.max(1, 1.62 / (w / h));
      // The six hang in an arc behind it: over it on a wide screen, in two rows above it on a phone
      seats = upright ? [[-1.2, 1.9, -1.5], [0, 1.94, -1.6], [1.2, 1.9, -1.5], [-1.2, 1.18, -1.5], [0, 1.22, -1.6], [1.2, 1.18, -1.5]] : [[-3.5, 0.28, -1.6], [-2.95, 1.04, -2.2], [-1.7, 1.17, -2.6], [-0.43, 1.2, -2.7], [0.82, 1.17, -2.6], [1.98, 1.04, -2.3]];
      if (cut) back = 1;
      track = cut ? dolly(cut.track, beat) : upright
        ? dolly([[0, [1.3, 0.5, 1.5], [0.3, 0, -0.2], 40], [1, [0.12, 1.4, 8.1], [0, 0.1, 0], 28], [1.5, [0, 1.35, 8.1], [0, 0.1, 0], 28], [2, [-0.06, 1.3, 8.1], [0, 0.1, 0], 28], [3, [0, 1, 6.6], [0, 0.05, 0], 28], [3.55, [0, 0.12, 2.6], [0, 0, 0], 32], [4, [0, 0.01, 0.62], [0, 0, 0], 35]], beat)
        : dolly([[0, [1.5, 0.55, 1.5], [0.4, 0, -0.3], 40], [1, [0.35, 1.02, 4.75], [0, 0.05, 0], 35], [1.5, [0.1, 0.95, 4.85], [0, 0.04, 0], 35], [2, [-0.12, 0.96, 4.85], [0, 0.05, 0], 35], [3, [0, 0.8, 4.6], [0, 0.02, 0], 35], [3.55, [0, 0.1, 2.3], [0, 0, 0], 35], [4, [0, 0.01, 0.62], [0, 0, 0], 40]], beat);
      run = fader([[0, 0.12], [0.8, 0.2], [1.2, 0.235], [1.65, 0.62], [2, 0.29], [3, 0.4], [3.4, 0.5], [4, 0.5]], beat);
      yaw = fader([[0, -0.75], [1, -0.62], [1.35, -0.78], [1.7, -1.12], [2, -0.66], [3, -0.9], [3.5, -1.5708], [4, -1.5708]], beat);
      shown = NaN;
    },
    grab,
    pose(p, dt, moved) {
      P = p;
      const calm = u.uKeen.value > 0 && u.uKeen.value < 1; const waiting = rest < 0.2; const warm = six.some((s) => (s.i === over ? s.warm < 1 : s.warm > 0));
      if (p.x === shown && !moved && !calm && !waiting && !warm && !byKey) return false;
      const free = smooth(0.6, 1, p.b) * (1 - smooth(3, 3.4, p.b));
      shown = p.x;
      const sx = cut ? 0 : (upright ? 0 : 0.14) * smooth(0.5, 1.1, p.b) * (1 - smooth(2.9, 3.4, p.b)); const sy = cut ? 0 : (upright ? 0.05 : -0.05) * smooth(0.5, 1.1, p.b) * (1 - smooth(2.9, 3.4, p.b));
      shoot(camera, track, p.x, { back: mix(back, 1, Math.max(1 - smooth(0.2, 0.9, p.b), smooth(3.1, 3.7, p.b))), dx: hand.lx * 0.16 * free, dy: -hand.ly * 0.1 * free, sx, sy });
      // Turning it: as far as its side, and no further, with a soft stop
      const want = hand.x * (upright ? 2.6 : 3.4) + spun; if (spinner && hand.x) spinner.value = String((want * 180) / Math.PI); /* the slider follows the hand, so the keys go on from where it is */ const base = yaw(p.x); const go = (base + want * free) + 0.62; const soft = 0.92; const r = -0.62 + Math.tanh(go / soft) * soft;
      turn.rotation.y = this.put ? this.put[1] : mix(base, r, free); under.rotation.y = turn.rotation.y; turn.updateMatrixWorld(true); under.updateMatrixWorld(true); measure();
      // The blade follows the finger along the film
      const gx = hand.got.blade || 0; const gy = hand.got['blade-y'] || 0; const len = Math.max(span.length(), W * 0.16);
      if (gx !== took[0] || gy !== took[1]) { mine += ((gx - took[0]) * W * span.x + (gy - took[1]) * H * span.y) / (len * len); took = [gx, gy]; byKey = 0; }
      const by = run(p.x); mine = clamp(by + mine, 0.004, 0.996) - by; const was = t; t = this.put ? this.put[0] : mix(by, by + mine, free);
      if (byKey && performance.now() - byKey > 400) byKey = 0;
      const at = Math.min(N - 1, Math.floor(t * N)); rest = Math.abs(t - was) > 0.0004 ? 0 : Math.min(1, rest + dt);
      if (rest > 0.12 && (!keen || keen.i !== at) && asked !== at) sharpen(at);
      if (keen && keen.i === at) u.uKeen.value = Math.min(1, u.uKeen.value + dt * 5); else u.uKeen.value = Math.max(0, u.uKeen.value - dt * 14);
      const still = keen && keen.i === at && u.uKeen.value > 0.02; const show = still ? mix(t, (at + 0.5) / N, 0) : t;
      u.uAt.value = show; const z = LONG / 2 - show * LONG; knife.position.z = z; below.position.z = z;
      // What the blade is showing is the light in the room
      const a = show * N - 0.5; const i0 = clamp(Math.floor(a), 0, N - 1); const i1 = Math.min(N - 1, i0 + 1); const k = clamp(a - i0); u.uFrame.value.set(mix(mean[i0][0], mean[i1][0], k), mix(mean[i0][1], mean[i1][1], k), mix(mean[i0][2], mean[i1][2], k));
      const c = Math.cos(turn.rotation.y); const s = Math.sin(turn.rotation.y); u.uN.value.set(s, c); u.uA.value.set(-rx * c + z * s, rx * s + z * c); u.uB1.value.set(rx * c + z * s, -rx * s + z * c); u.uSpot.value.set(z * s, 0.1, z * c);
      solid.material.uniforms.uEye.value.copy(camera.position).applyMatrix4(M.copy(turn.matrixWorld).invert()); mirror.material.uniforms.uEye.value.copy(camera.position).applyMatrix4(M.copy(under.matrixWorld).invert());
      // The sealed ones
      over = hand.on ? -1 : pick(hand.nx, hand.ny); const come = smooth(0.35, 1.1, p.b) * (1 - smooth(3, 3.5, p.b));
      six.forEach((q, i) => {
        const [x, y, zz] = seats[i]; const float = Math.sin(p.x * 1.1 + i * 1.9) * 0.035; q.warm = clamp(q.warm + (i === over ? dt * 7 : -dt * 5)); const w = smooth(0, 1, q.warm);
        q.m.position.set(x * (1.7 - 0.7 * come), y + float + (1 - come) * 0.9 - w * 0.02, zz + w * 0.3); q.m.rotation.set(0.05 - y * 0.03, -x * 0.1 - 0.12 + w * 0.1, 0); q.m.scale.setScalar(upright ? 1.04 : 1.06); q.m.material.uniforms.uWarm.value = w; q.m.visible = come > 0.01 && !!q.m.material.uniforms.uMap.value;
      });
      // Where in the film this is
      const say = free > 0.5 && p.b < 2.35; const sec = show * SECONDS; label.say(say ? `0:${String(Math.floor(sec)).padStart(2, '0')}` : '', A.set(0, ry, z).applyMatrix4(turn.matrixWorld), camera, W, H, upright ? 18 : 24);
      if (range && document.activeElement !== range) range.value = sec.toFixed(1); if (range) range.setAttribute('aria-valuetext', `${Math.round(sec)} seconds in`);
      const o = over >= 0 && !phone ? six[over] : null; name.say(o ? o.name : '', o && C.copy(o.m.position).setY(o.m.position.y - 0.42), camera, W, H, 0); el.parentElement.classList.toggle('is-over', over >= 0);
      return true;
    },
    tap(x, y) { const i = pick(x, y); if (i >= 0) play(six[i]); },
    front: true, fresh() { mine = 0; spun = 0; if (spinner) spinner.value = '0'; took = [hand.got.blade || 0, hand.got['blade-y'] || 0]; },
    cutAt: (p) => { if (p.exit <= 0) return [0, 0]; A.copy(knife.position).setX(0).applyMatrix4(turn.matrixWorld).project(camera); return [clamp(A.x, -1, 1), 0]; },
    /** What there is to say about it, for the visitor's own film. In that film, put holds the blade and the turn, and settled waits for the sharp frame. */
    note: () => [t, turn.rotation.y], put: null, settled: () => shelf.get(asked)?.catch(() => {}),
    /** For the tests. */
    get at() { return t; }, get turned() { return turn.rotation.y; }, six,
    off() {
      gone = true; range?.removeEventListener('input', typed); spinner?.removeEventListener('input', spins); label.off(); name.off(); el.parentElement.classList.remove('is-over');
      shelf.forEach((m) => m.then((q) => q.dispose()).catch(() => {})); strike(scene, [map, L, R, T, B, ...textures]);
    },
  };
}
