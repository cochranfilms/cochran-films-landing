/**
 * Shot 6. You take this one.
 *
 * A gold curtain sweeps open on the Mayor's Inaugural Ball. The front row, the back row, the flowers and the drapes each stand
 * where they stood, so there is room between them. The visitor presses the shutter: one flash, and from then on it is the photo,
 * untouched. The camera backs away and the moment is a 4 by 6 print, then backs away again and the print is on a theater screen.
 * The curtains close.
 */
import { BoxGeometry, Color, ExtrudeGeometry, Group, Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Shape } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, mix, smooth } from '../mark.js';
import { drape } from './drape.js';
import { dolly, shoot, strike } from './gear.js';
import { LIGHT, numbers, sheet } from './relief.js';

const AT = (n) => `/assets/take/depth/inaugural-ball/${n}.webp`;
const TALL = 1126 / 2000; // the photo, one wide
const D = 4; // from the camera to where the print will be
const away = (n) => (D * 1.02) / (0.66 + 0.34 * n); // the front row right behind it, the drapes two meters further
const INCH = D / 5.6; // the photo is 5.6 inches wide on a 6 inch print
const PRINT = [6 * INCH, 4 * INCH, 0.2 * INCH]; // wide, tall, border
const DOWN = -(PRINT[1] / 2 - PRINT[2] - (D * TALL) / 2); // the print's middle, below the photo's
const SCREEN = [6.9, 3.88];

export default async function ball({ el, hand, picture, phone, breath, wake }) {
  const scene = new Scene(); scene.background = new Color(0.0012, 0.001, 0.0009); const camera = new PerspectiveCamera(37, 1, 0.05, 60);
  const img = el.querySelector('img'); const src = (phone && img?.getAttribute('srcset')?.trim().split(/\s+/)[0]) || img?.getAttribute('src') || '/assets/photos/inaugural-ball.webp'; // the same file the page itself shows
  const [cut, far, fill, photo] = await Promise.all([...['cut', 'far', 'fill'].map((n) => picture(AT(n), { mips: false })), picture(src, { width: phone ? 1100 : 1700 })]);
  const all = [cut, far, fill, photo]; all.forEach((t) => { t.colorSpace = ''; }); photo.anisotropy = 4;
  await breath();

  /* ——— The ball ——— */
  const w = 240; const h = 135; const tiles = numbers(far, 3, w, h); const cuts = numbers(cut, 2, w * 2, h * 2);
  const u = { uPhoto: { value: photo }, uCut: { value: cut }, uFill: { value: fill }, uLean: { value: 0 }, uFlash: { value: 0 } };
  const guests = (k) => new ShaderMaterial({ uniforms: u, defines: { ['L' + k]: '' }, transparent: true, depthWrite: false, toneMapped: false, side: 2,
    vertexShader: 'varying vec2 vUv; varying float vZ; void main(){ vUv = uv; vZ = -position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uPhoto, uCut, uFill; uniform float uLean, uFlash; varying vec2 vUv; varying float vZ; ${LIGHT}
void main(){
  vec2 k = clamp(vUv, vec2(.002), vec2(.998)); vec2 q = vec2(k.x, clamp(k.y, .006, .994)); vec3 c = texture2D(uPhoto, k).rgb; float back = texture2D(uCut, vec2(q.x, (q.y + 1.) * .5)).r; float front = texture2D(uCut, vec2(q.x, q.y * .5)).r; float a = 1.;
  float lo = mix(.55, .0, uLean), hi = mix(.95, .22, uLean);
  #ifdef L0
    c = mix(c, texture2D(uFill, vec2(q.x, (q.y + 1.) * .5)).rgb, smoothstep(lo, hi, max(back, front)));
    vec2 e = smoothstep(vec2(0.), vec2(.1, .16), vec2(min(vUv.x, 1. - vUv.x), 1. - vUv.y)); a = e.x * e.y; // the cloth goes on past the edge of the photo
  #endif
  #ifdef L1
    c = mix(c, texture2D(uFill, q * vec2(1., .5)).rgb, smoothstep(lo, hi, front)); a = mix(back, smoothstep(.1, .85, back), uLean) * smoothstep(.0, .045, min(vUv.x, 1. - vUv.x));
  #endif
  #ifdef L2
    a = mix(front, smoothstep(.15, .9, front), uLean);
  #endif
  if (a < .004) discard; float ground = smoothstep(.0, .13, vUv.y); // the light ends at their feet
  vec3 l = lin(c) * mix(.02, 1., ground) * (1. + uFlash * 5. * pow(${(D * 1.05).toFixed(2)} / vZ, 3.)); gl_FragColor = vec4(uFlash > .001 ? out1(l) : mix(out1(l), c, step(.999, ground)), a);
}` });
  const live = new Group(); const there = new Group(); scene.add(live, there); // before the flash, and after
  tiles.forEach((t, k) => { const m = new Mesh(sheet(t, away, { w, h, wide: 1, tall: TALL, over: k ? 0.02 : 0, fine: phone ? 4 : 2.5, ...(k ? { cut: cuts[k - 1], cw: w * 2, ch: h * 2 } : {}) }), guests(k)); m.renderOrder = 2 + k; m.frustumCulled = false; live.add(m); });
  await breath();
  const behind = drape(44, { phone, seed: 1.7 }); behind.position.z = -away(0) - 0.12; behind.u.uX.value.set(-9, 9); behind.u.uDeep.value = 0.09; behind.u.uPool.value.set(-0.2, 0.9, 5.4); behind.u.uLit.value = 1.25; behind.u.uY.value.set(-1.5, 9); behind.renderOrder = 0; live.add(behind);
  const carpet = new Mesh(new PlaneGeometry(18, 4), new ShaderMaterial({ toneMapped: false, vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; ${LIGHT} void main(){ float d = (-vP.z - 3.6) / 2.4; float soft = hash(floor(vP.xz * 90.)) * .12 + .9; gl_FragColor = vec4(out1(vec3(.42, .3, .15) * soft * smoothstep(.55, 1.02, d) * smoothstep(1.06, .9, d) * .62 * exp(-vP.x * vP.x / 26.)), 1.); }` }));
  carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, -1.5, -5.2); live.add(carpet);
  // The curtain it all starts behind. Two halves
  const near = [-1, 1].map((s) => { const c = drape(9, { phone, seed: s + 2 }); c.position.z = -1.5; c.renderOrder = 20; scene.add(c); return c; });

  /* ——— The print, the screen it is on, and the theater ——— */
  const print = new Mesh(new BoxGeometry(PRINT[0], PRINT[1], 0.012), new ShaderMaterial({ uniforms: { uPhoto: u.uPhoto, uTurn: { value: 0 } }, toneMapped: false,
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D uPhoto; uniform float uTurn; varying vec3 vP; varying vec3 vN; ${LIGHT}
void main(){ vec2 k = vec2(vP.x / ${D.toFixed(3)} + .5, (vP.y + ${DOWN.toFixed(4)}) / ${(D * TALL).toFixed(4)} + .5); vec3 paper = vec3(.952, .936, .905) * (vN.z > .5 ? 1. - .045 * smoothstep(-1.4, 1.4, vP.x + vP.y) : .55); vec2 d = abs(k - .5) - .5; vec2 f = fwidth(k); float a = smoothstep(.5, -.5, max(d.x / f.x, d.y / f.y)) * step(.5, vN.z);
  gl_FragColor = vec4(mix(paper, texture2D(uPhoto, clamp(k, .001, .999)).rgb, a), 1.); }` }));
  const holder = new Group(); holder.position.set(0, DOWN, -D); print.position.z = -0.006; holder.add(print); there.add(holder);
  const lit = new Mesh(new PlaneGeometry(60, 40), new ShaderMaterial({ uniforms: { uOn: { value: 0 }, uTilt: { value: 0 } }, toneMapped: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOn, uTilt; varying vec2 vP; ${LIGHT}
float box(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float s = box(vP, vec2(${(SCREEN[0] / 2).toFixed(2)}, ${(SCREEN[1] / 2).toFixed(2)})); float on = smoothstep(.02, -.01, s); float c = cos(uTilt), n = sin(uTilt); vec2 q = mat2(c, n, -n, c) * (vP - vec2(.05, -.09));
  float felt = .85 + .3 * n2(vP * 46.) * n2(vP * 13. + 4.); vec3 table = vec3(.075, .054, .034) * felt * exp(-dot(vP * vec2(.2, .3), vP * vec2(.2, .3))) * (1.2 + uOn * .9); table *= .16 + .84 * smoothstep(-.02, .42, box(q, vec2(${(PRINT[0] / 2).toFixed(3)}, ${(PRINT[1] / 2).toFixed(3)}) - .05)); // the print lies on dark cloth, and keeps the light off it
  vec3 wall = vec3(.022, .016, .01) * exp(-max(s, 0.) * 1.6) * uOn; gl_FragColor = vec4(out1(mix(wall, table, mix(1., on, uOn))), 1.); }` }));
  lit.position.set(0, DOWN, -D - 0.03); there.add(lit);
  const theater = new Group(); there.add(theater); const wing = [-1, 1].map((s) => { const c = drape(phone ? 11 : 15, { phone, seed: s * 3 + 5 }); c.position.z = -D + 0.75; theater.add(c); return c; });
  const top = drape(phone ? 20 : 30, { phone, seed: 9 }); top.position.z = -D + 1.15; theater.add(top);
  const seat = new Shape(); seat.moveTo(-0.27, -0.6); seat.lineTo(-0.27, 0.1); seat.quadraticCurveTo(-0.27, 0.27, -0.1, 0.27); seat.lineTo(0.1, 0.27); seat.quadraticCurveTo(0.27, 0.27, 0.27, 0.1); seat.lineTo(0.27, -0.6);
  const one = new ExtrudeGeometry(seat, { depth: 0.08, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 5 }); const row = mergeGeometries(Array.from({ length: 21 }, (_, i) => one.clone().translate((i - 10) * 0.66, 0, 0)));
  const back = new ShaderMaterial({ uniforms: { uOn: { value: 0 } }, toneMapped: false, vertexShader: 'varying vec3 vN; varying vec3 vP; void main(){ vN = normalMatrix * normal; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uOn; varying vec3 vN; varying vec3 vP; ${LIGHT} void main(){ vec3 n = normalize(vN); float rim = pow(max(0., n.y), 1.6) * .5 + pow(1. - max(0., n.z), 2.) * .2; gl_FragColor = vec4(out1(vec3(.003, .0025, .002) + vec3(1., .74, .42) * rim * .085 * uOn), 1.); }` });
  const rows = [0, 1, 2].map((i) => { const m = new Mesh(row, back); m.renderOrder = 10 + i; m.frustumCulled = false; theater.add(m); return m; });
  const white = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({ uniforms: { uA: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'uniform float uA; void main(){ gl_FragColor = vec4(1., .985, .955, uA); }' })); white.renderOrder = 60; white.frustumCulled = false; white.visible = false; scene.add(white);
  await breath();

  /* ——— The shutter ——— */
  const button = /** @type {HTMLButtonElement | null} */ (el.querySelector('.cx-shutter')); const words = /** @type {HTMLElement | null} */ (el.querySelector('.cx-day__copy')); let said = ''; let taken = false; let clock = -1; let gone = 0; let past = 0;
  const mark = () => { button?.setAttribute('aria-disabled', String(taken || clock >= 0)); button?.setAttribute('aria-label', taken ? 'You took it' : 'Take the photo'); };
  const fire = () => { if (taken || clock >= 0 || !P || P.b < 0.6 || P.b > 1.7) return; clock = 0; mark(); el.dispatchEvent(new CustomEvent('cx-shutter', { bubbles: true, detail: { b: P.b } })); wake(); };
  button?.addEventListener('click', fire); mark();

  let track; let when = (b) => b; let shown = NaN; let upright = false; let P = null; let swing = 0; let was = 0; let view = [1, 1];
  return {
    scene, camera, textures: () => all, calm: true, get mm() { return Math.round(36 / view[0]); },
    size(W, H, beat) {
      camera.aspect = W / H; camera.updateProjectionMatrix(); upright = W / H < 0.9;
      const part = upright ? ((1.17 * W) / H) * TALL : Math.min(0.8, ((0.83 * W) / H) * TALL); const mm = 12 / (TALL / 2 / part); view = [(TALL / part) * (W / H), TALL / part]; // what the lens sees, one meter away
      const print1 = Math.max(PRINT[0] / (upright ? 0.88 : 0.5) / view[0], PRINT[1] / 0.74 / view[1]) - D; const house = Math.max((SCREEN[0] / (upright ? 0.92 : 0.56)) / view[0], SCREEN[1] / 0.6 / view[1]) - D; const look = [0, 0, -D]; const lower = [0, DOWN, -D];
      track = dolly([[0, [0, 0.05, 1.5], look, mm * 0.86], [0.95, [0, 0, 0], look, mm], [1.5, [0, 0, 0], look, mm], [1.74, [0, DOWN, print1], lower, mm], [1.82, [0, DOWN, print1], lower, mm], [2.25, [0, DOWN * 0.5, house], [0, DOWN * 0.5, -D], mm], [4, [0, DOWN * 0.5, house + 0.5], [0, DOWN * 0.5, -D], mm]], beat);
      const reach = house + D; const half = (view[0] * (reach - 0.5)) / 2; const up = (view[1] * reach) / 2; const [sx, sy] = lift(4); const roof = Math.max(SCREEN[1] / 2 + 0.35, up * (1 - sy * 2) * 0.66); const hem = Math.min(-SCREEN[1] / 2 - 0.55, -up * (1 + sy * 2) * (upright ? 0.86 : 0.8));
      wing.forEach((c, k) => { const s = k ? 1 : -1; c.userData.x = [s * (half * (1 + Math.abs(sx) * 2) + 0.9), s * (SCREEN[0] / 2 + 0.12)]; c.u.uY.value.set(hem, Math.max(roof + 0.6, up * 1.1)); c.u.uLow.value = 0.5; });
      top.u.uX.value.set(-half * 1.25, half * 1.25); top.u.uY.value.set(roof, Math.max(roof + 0.8, up * (1.1 - sy * 2) + 0.5)); top.u.uDeep.value = 0.13; top.u.uLit.value = 0.34; top.u.uPool.value.set(0, roof, 9);
      rows.forEach((m, i) => { const d = [8.2, 6.4, 4.7][i] * (upright ? 0.62 : 1); m.position.set(i % 2 ? 0.33 : 0, -(view[1] * d) * (0.5 + sy) + [0.52, 0.42, 0.3][i] * (upright ? 1.5 : 1), house - d); });
      near.forEach((c) => { c.u.uY.value.set(-view[1] * 2.6, view[1] * 2.6); }); shown = NaN;
      when = beat;
    },
    pose(p, dt, moved) {
      P = p; const busy = clock >= 0 || Math.abs(swing) > 0.002;
      if (p.x === shown && !moved && !busy) return false;
      shown = p.x;
      // The moment is taken by the button, or by walking past it. Going all the way back opens it again
      if (!taken && clock < 0 && p.b > 1.5) { if (dt && p.b < 1.6) { clock = 0.2; mark(); } else { taken = true; gone = 1; mark(); } }
      if (taken && p.b < 0.42) { taken = false; clock = -1; gone = 0; mark(); }
      const still = clock >= 0 ? smooth(0, 0.2, clock) : 0;
      if (clock >= 0) { clock += dt; if (clock >= 0.22 && !taken) { taken = true; mark(); } if (taken) gone = smooth(0.85, 2.5, clock); if (clock > 2.6) { clock = -1; gone = 1; } }
      const flash = clock >= 0.22 ? Math.exp(-(clock - 0.22) * 7) : 0; u.uFlash.value = flash; white.material.uniforms.uA.value = Math.min(1, flash * 1.06); white.visible = flash > 0.004;
      live.visible = !taken; there.visible = taken; const b = taken ? Math.max(p.b, mix(1.5, 1.74, gone)) : Math.min(p.b, 1.5);

      // Before it: the scroll and the hand walk the camera from side to side, and there is room between everyone
      const free = taken ? 0 : (1 - still) * smooth(0.5, 0.95, p.b); const side = mix(-0.42, 0.34, smooth(0.75, 1.5, p.b)); const dx = (side + hand.lx * 0.5 - (hand.got.look || 0) * 1.1) * free; const dy = -hand.ly * 0.14 * free; const [sx, sy] = lift(b);
      shoot(camera, track, when(b), { dx: Math.tanh(dx / 0.52) * 0.52, dy, sx, sy }); u.uLean.value = smooth(0.01, 0.16, Math.hypot(camera.position.x, camera.position.y) + Math.abs(camera.position.z) * 0.2);

      // The curtain in front opens on it
      const open = smooth(0.3, 0.92, p.b); near.forEach((c, k) => { const s = k ? 1 : -1; const r = view[0] * 1.6 + 0.8; c.visible = open < 0.999; c.u.uX.value.set(s * (r + open * 1.6), s * mix(-0.06, r + 0.7, open)); c.u.uDeep.value = 0.07 + 0.13 * open; c.u.uSwing.value = s * -0.35 * Math.sin(open * Math.PI); c.u.uPool.value.set(-0.4, 0.3, 2.4); c.u.uLit.value = 1.35; });

      // The print is laid down as the camera backs away, and then the room around it is a theater
      const laid = smooth(1.5, 1.74, b); holder.rotation.z = -0.03 * laid; holder.position.z = -D + 0.1 * Math.sin(laid * Math.PI); lit.material.uniforms.uTilt.value = -0.03 * laid; const seen = smooth(1.8, 2.12, b); theater.visible = b > 1.76; lit.material.uniforms.uOn.value = seen; back.uniforms.uOn.value = seen;
      const shut = smooth(2.32, 3.12, p.b); const v = dt ? (shut - was) / Math.max(dt, 0.008) : 0; was = shut; swing += (clamp(v * 0.5, -0.5, 0.5) - swing) * (1 - Math.exp(-dt * 4)); if (!dt || Math.abs(swing) < 0.002) swing = 0; // the hem follows late
      wing.forEach((c, k) => { const s = k ? 1 : -1; const [out, inn] = c.userData.x; const e = mix(inn, s * -0.12, shut); c.u.uX.value.set(out, e); c.position.z = -D + 0.75 + k * 0.1 * shut; c.u.uDeep.value = mix(0.24, 0.1, clamp(Math.abs(e - out) / Math.abs(out))); c.u.uSwing.value = s * swing * 0.6; c.u.uLit.value = mix(0.34, 1.15, smooth(0.2, 1, shut)); c.u.uPool.value.set(mix(s * 3.4, -0.5, shut), mix(-0.3, 0.5, shut), mix(1.9, 4.8, shut)); });
      const say = (1 - smooth(2.02, 2.3, p.b)).toFixed(2); if (words && say !== said) { said = say; words.style.opacity = say; words.style.visibility = Number(say) < 0.02 ? 'hidden' : ''; } // the words are done before the screen passes behind them
      past = p.b; return true;
    },
    front: true, cutIn: (k) => 1 - smooth(0, 0.5, k),
    cutOut: () => 0,
    grab: () => (P && P.b > 0.4 && !taken ? 'look' : ''), tap: (_x, y) => { if (y > -0.25) fire(); },
    /** For the tests, and for the visitor's own cut. */
    fire, get taken() { return taken; }, get gone() { return gone; }, get past() { return past; }, u,
    off() { button?.removeEventListener('click', fire); if (words) { words.style.opacity = ''; words.style.visibility = ''; } strike(scene, all); },
  };
  /** Where in the frame it sits: up out of the way of the words, and in the middle once they are gone. */
  function lift(b) { const k = smooth(2, 2.3, b); const s = smooth(1.5, 1.74, b); return upright ? [0, mix(0.11, 0.04, k)] : [mix(mix(0.1, 0.205, s), 0, smooth(1.8, 2.5, b)), mix(0.02, 0, k)]; }
}
