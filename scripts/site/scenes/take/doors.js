/**
 * Shot 3. Eight doors.
 *
 * A round studio with eight tall doorways, and Shawntà Hooks in every one. Each portrait is a place: she stands in front of the
 * wall behind her, so leaning to one side lets you look around her. The softbox pops once as each door comes round, and what it
 * lights is the photo exactly as it was taken. Dragging spins the room.
 */
import { Color, Group, Matrix4, Mesh, PerspectiveCamera, Scene, ShaderMaterial, Vector2, Vector3 } from 'three';
import { clamp, mix, smooth } from '../mark.js';
import { dolly, fader, shoot, strike } from './gear.js';
import { LIGHT, numbers, sheet } from './relief.js';
import { cloth, DOOR, flare, floor, plane, plaster, poured, R, softbox, THICK, walls } from './rotunda.js';

const N = 8;
const AT = (n) => `/assets/take/depth/doors/${n}.webp`;
// The light in each photo, and how much of its doorway the photo fills. Both from scripts/site/take/depth.py
const GLOW = [[0.578, 0.397, 0.328], [0.563, 0.487, 0.522], [0.434, 0.312, 0.234], [0.688, 0.476, 0.436], [0.556, 0.41, 0.332], [0.496, 0.346, 0.252], [0.569, 0.396, 0.32], [0.551, 0.409, 0.325]];
const FULL = [1, 0.867, 0.9985, 0.9985, 1, 1, 0.9985, 0.902];
const EYE = [0, 1.28, 1.6]; // where each photo is exactly the photo
const NEAR = R + THICK + EYE[2]; // from there to the back of a doorway
const away = (n) => NEAR / (0.862 + 0.138 * n); // and the wall behind her, nearly a meter further

export default async function doors({ el, hand, picture, phone, breath, wake }) {
  const scene = new Scene(); scene.background = new Color(0.0014, 0.0012, 0.001); const camera = new PerspectiveCamera(37, 1, 0.05, 40);
  const shots = [...el.querySelectorAll('.cx-shots img')].slice(0, N).map((i) => i.getAttribute('src') || '');
  const [cut, far, fill, ...photos] = await Promise.all([...['cut', 'far', 'fill'].map((n) => picture(AT(n), { mips: false })), ...shots.map((s) => picture(s, { width: phone ? 540 : 760 }))]);
  const all = [cut, far, fill, ...photos]; all.forEach((t) => { t.colorSpace = ''; }); photos.forEach((t) => { t.anisotropy = 4; });
  await breath();

  /** @type {Record<string, { value: any }>} */
  const u = { uGlow: { value: GLOW.map((g) => new Vector3(...g)) }, uLit: { value: new Float32Array(N).fill(0.3) }, uLamp: { value: new Vector3() }, uPop: { value: 0 }, uEye: { value: new Vector3() } };
  const ring = new Group(); scene.add(ring); const room = new Mesh(walls(), plaster(u)); room.renderOrder = 0; const ground = new Mesh(floor(), poured(u)); ground.renderOrder = -10; ring.add(room, ground);
  await breath();

  /* ——— What stands in the doorways ——— */
  const w = 96; const h = 144; const tiles = numbers(far, 2, w * N, h); const cuts = numbers(cut, 1, w * N, h); const crop = (a, i) => { const o = new Uint8Array(w * h); for (let y = 0; y < h; y += 1) o.set(a.subarray((y * N + i) * w, (y * N + i) * w + w), y * w); return o; };
  const wide = DOOR[0] / NEAR; const tall = DOOR[1] / NEAR; const lift = (DOOR[1] / 2 - EYE[1]) / NEAR; const shape = { w, h, wide, tall, fine: phone ? 4 : 3 };
  const inside = (i, front, under) => new ShaderMaterial({
    uniforms: { uPhoto: { value: photos[i] }, uCut: { value: cut }, uFill: { value: fill }, uOne: { value: new Vector2(i, FULL[i]) }, uOn: { value: 0.3 }, uLean: { value: 0 }, uFrom: { value: new Vector3() } },
    transparent: true, depthWrite: false, depthTest: !under, toneMapped: false, side: 2, defines: { ...(front ? { FRONT: '' } : {}), ...(under ? { UNDER: '' } : {}) },
    vertexShader: 'varying vec2 vUv; varying vec3 vP; void main(){ vUv = uv; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uPhoto, uCut, uFill; uniform vec2 uOne; uniform float uOn, uLean; uniform vec3 uFrom; varying vec2 vUv; varying vec3 vP; ${LIGHT}
void main(){
  vec2 k = clamp(vUv, vec2(.003), vec2(.997)); float v = k.y / uOne.y; vec3 raw = texture2D(uPhoto, vec2(k.x, min(v, .998))).rgb; vec3 soft = texture2D(uFill, vec2((clamp(vUv.x, .012, .988) + uOne.x) / 8., clamp(vUv.y, .008, .992))).rgb; float a = texture2D(uCut, vec2((clamp(vUv.x, .004, .996) + uOne.x) / 8., k.y)).r;
  float past = max(smoothstep(.0, .015, max(abs(vUv.x - .5), abs(vUv.y - .5)) - .485), smoothstep(.985, 1.01, v)); vec3 c = raw;
  #ifdef FRONT
    a = mix(a, smoothstep(.12, .9, a), uLean); if (a < .01) discard;
  #else
    c = mix(raw, soft, max(past, smoothstep(mix(.55, .0, uLean), mix(.95, .25, uLean), a))); a = 1.; // from the front it is the photo. Lean, and there is a wall behind her
  #endif
  #ifdef UNDER
    float t = (-${R.toFixed(2)} - uFrom.z) / (vP.z - uFrom.z); vec3 q = uFrom + (vP - uFrom) * t; if (abs(q.x) > ${(DOOR[0] / 2).toFixed(3)} || q.y < 0.) discard; float d = max(0., q.y); a *= .3 * exp(-d * 1.5) * smoothstep(2.25, 1.6, d);
  #endif
  vec3 got = out1(lin(c) * uOn * (1. + (uOn - 1.) * .2)); gl_FragColor = vec4(mix(got, c, smoothstep(.96, 1., uOn) * smoothstep(1.04, 1., uOn)), a);
}` });
  const sets = [];
  for (let i = 0; i < N; i += 1) {
    const place = new Group(); place.rotation.y = -(i / N) * Math.PI * 2; ring.add(place); const back = sheet(crop(tiles[0], i), away, { ...shape, over: 0.24 }); const her = sheet(crop(tiles[1], i), away, { ...shape, over: 0.05, cut: crop(cuts[0], i) });
    const parts = [[back, 0], [her, 1]].map(([g, k]) => { const geo = /** @type {any} */ (g); const p = geo.attributes.position; for (let q = 0; q < p.count; q += 1) p.setXYZ(q, p.getX(q), p.getY(q) + EYE[1] + lift * -p.getZ(q), p.getZ(q) + EYE[2]); const m = new Mesh(geo, inside(i, !!k, false)); m.renderOrder = 2 + Number(k); const below = new Mesh(geo, inside(i, !!k, true)); below.renderOrder = -6 + Number(k); below.scale.y = -1; m.frustumCulled = below.frustumCulled = false; place.add(m, below); return [m, below]; }).flat();
    sets.push({ place, parts, on: 0.3, busy: false }); await breath();
  }

  /* ——— The softbox ——— */
  const box = new Mesh(softbox(), cloth(u)); box.renderOrder = 8; const bloom = new Mesh(plane(), flare(u)); bloom.renderOrder = 9; scene.add(box, bloom);

  const range = /** @type {HTMLInputElement | null} */ (el.querySelector('[data-knob="door"]')); let keyed = 0; const typed = () => { if (range) { keyed = Number(range.value) - 1 - nearest(turn); wake(); } };
  range?.addEventListener('input', typed);
  let track; let spin; let shown = NaN; let last = 0; let flash = 0; let rest = 0; let extra = 0; let took = 0; let turn = 0; let upright = false; let P = null; const hang = new Vector3(); const lampIn = u.uLamp.value; const M = new Matrix4(); const V = new Vector3(); const nearest = (t) => ((Math.round(t) % N) + N) % N;
  return {
    scene, camera, textures: () => all, sets,
    size(W, H, beat) {
      camera.aspect = W / H; upright = W / H < 0.9; const part = upright ? Math.min(0.47, ((0.7 * W) / H) * 1.5) : Math.min(0.72, ((0.42 * W) / H) * 1.5); const mm = 12 / (DOOR[1] / 2 / part / (NEAR - THICK)); const e = EYE;
      track = dolly([[0, [e[0], e[1] + 0.12, e[2] + 0.75], [0, 1.2, -R], mm * 0.94], [1, e, [0, e[1], -R], mm], [2, e, [0, e[1], -R], mm], [3, [0, e[1], e[2] - 0.2], [0, e[1], -R], mm], [3.5, [0.3, 1.1, upright ? -1.1 : -1.7], [0.44, 0.93, -R - THICK], mm * (upright ? 1.7 : 1.15)], [4, [0.47, 0.89, -3.3], [0.48, 0.88, -R - THICK - 0.3], mm * (upright ? 1.7 : 1.15)]], beat);
      spin = fader([[0, -0.55], [1, 0], [2, N], [4, N]], beat); shown = NaN;
      hang.set(upright ? 0.9 : 1.5, upright ? 1.84 : 1.86, -3); box.scale.setScalar(upright ? 0.5 : 0.95);
    },
    pose(p, dt, moved) {
      P = p; const busy = flash > 0.003 || Math.abs(extra - Math.round(extra)) > 0.0008 || Math.abs(keyed) > 0.001 || sets.some((s) => s.busy);
      if (p.x === shown && !moved && !busy) return false;
      shown = p.x; const free = 1 - smooth(2.55, 3, p.b); const hold = smooth(0.7, 1, p.b) * (1 - smooth(2.9, 3.2, p.b));
      const lx = upright ? 0 : 0.14; const off = 1 - smooth(3, 3.5, p.b); shoot(camera, track, p.x, { dx: hand.lx * 0.62 * hold, dy: -hand.ly * 0.16 * hold, sx: lx * off, sy: (upright ? 0.2 : 0.02) * off });
      // Scrolling brings the doors round one at a time, and each one gets its moment. A drag spins the room, and it settles on a door
      const s = spin(p.x); const eased = s - (Math.sin(s * Math.PI * 2) / (Math.PI * 2)) * 0.88; const went = hand.x - took; took = hand.x; extra -= went * (upright ? 2.6 : 3.4);
      if (keyed) { const k = keyed * (1 - Math.exp(-dt * 6)); extra += k; keyed -= k; if (Math.abs(keyed) < 0.002) { extra += keyed; keyed = 0; } } else if (!hand.on && Math.abs(hand.vx) < 0.25) extra += (Math.round(extra) - extra) * (1 - Math.exp(-dt * 6));
      if (free < 1) extra += (Math.round(extra / N) * N - extra) * (1 - free); // the last one is the one at her desk
      turn = eased + extra; ring.rotation.y = (turn / N) * Math.PI * 2; ring.updateMatrixWorld(true);
      // One soft pop as each door comes past, and never more than two in a second
      const door = Math.round(turn); rest -= dt; if (door !== last) { last = door; if (rest <= 0 && dt > 0) { flash = 1; rest = 0.55; } } flash *= Math.exp(-dt * 5.5); u.uPop.value = 0.3 + flash * 1.4;
      const front = nearest(turn);
      sets.forEach((d, i) => {
        let a = turn - i; a -= Math.round(a / N) * N; const face = 1 - smooth(0.12, 0.62, Math.abs(a)); const want = mix(0.27, 1, face); d.on = dt ? d.on + (want - d.on) * (1 - Math.exp(-dt * 9)) : want; d.busy = Math.abs(d.on - want) > 0.002; if (!d.busy) d.on = want; u.uLit.value[i] = d.on * (1 + (i === front ? flash * 0.5 : 0));
        const seen = Math.abs(a) < 1.75; d.place.visible = seen; if (!seen) return; V.copy(camera.position).applyMatrix4(M.copy(d.place.matrixWorld).invert()); const lean = smooth(0.02, 0.2, Math.hypot(V.x - EYE[0], V.y - EYE[1]) + Math.abs(V.z - EYE[2]) * 0.3);
        d.parts.forEach((m) => { const q = m.material.uniforms; q.uOn.value = d.on * (1 + (i === front ? flash * 0.32 : 0)); q.uLean.value = lean; q.uFrom.value.set(V.x, -V.y, V.z); });
      });
      const drop = smooth(3, 3.4, p.b) * 1.6; box.position.set(hang.x, hang.y + drop, hang.z); V.set(0.15, 1.2, -2.15); box.lookAt(V.multiplyScalar(-1).add(box.position).add(box.position)); bloom.position.copy(box.position); bloom.quaternion.copy(camera.quaternion); box.visible = bloom.visible = drop < 1.5;
      M.copy(ring.matrixWorld).invert(); lampIn.copy(box.position).applyMatrix4(M);
      if (range && !keyed) { if (document.activeElement !== range) range.value = String(front + 1); range.setAttribute('aria-valuetext', `Look ${front + 1} of 8`); }
      return true;
    },
    /** Every visit starts at the first door, whatever was dragged before it. */
    fresh() { took = hand.x; extra = 0; keyed = 0; },
    cutIn: (k) => 1 - smooth(0, 0.55, k),
    cutAt: () => { V.set(0.48, 0.86, -R - THICK - 0.3).project(camera); return [clamp(V.x, -1, 1), clamp(V.y, -1, 1)]; },
    /** For the tests, and for the visitor's own cut. */
    get turn() { return turn; }, get beat() { return P?.b; }, u,
    off() { range?.removeEventListener('input', typed); strike(scene, all); },
  };
}
