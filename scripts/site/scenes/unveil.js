/**
 * The top of /characters. Something is standing under a gold cloth. Flare snaps his fingers, the cloth comes off, and there
 * is one of the sample characters. Asked again, the cloth drops back over it and somebody else is under there.
 */
import { AdditiveBlending, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial } from 'three';
import { COLORS, KINDS, NAMES, Pal } from './cast.js';
import { Cloth } from './cloth.js';
import { grit, paint } from './kit.js';
import { Mark, clamp, contact, dice } from './mark.js';

const TINT = { coffee: 'teal', gym: 'red', garden: 'pink', paint: 'blue', bakery: 'purple', home: 'orange' };
/** Where the cloth stands from Flare's mark, in his units. The page puts its picture in the same spot. */
const SPOT = 3.75;

export default async function unveil({ el, canvas, phone, env, breath }) {
  const next = dice(5);
  const host = el.querySelector('.cx-cue');
  const scene = new Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const camera = new PerspectiveCamera(19, 1, 1, 70);
  const mark = new Mark({ el, canvas, camera, far: 70 });

  /* The floor is only as big as the light on it, so there is no edge to see. */
  const pool = paint(512, 512, (g) => { const c = g.createRadialGradient(256, 256, 0, 256, 256, 256); c.addColorStop(0, 'rgba(255,255,255,1)'); c.addColorStop(0.45, 'rgba(255,255,255,.86)'); c.addColorStop(0.78, 'rgba(255,255,255,.28)'); c.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = c; g.fillRect(0, 0, 512, 512); });
  const floor = new Mesh(new PlaneGeometry(19, 15), new MeshStandardMaterial({ color: '#5a3d1f', map: pool, transparent: true, roughness: 0.62, bumpMap: grit(next, 0.4, [26, 20]), bumpScale: 0.4, envMapIntensity: 0.4, depthWrite: false }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(1.9, 0, -0.6); floor.receiveShadow = true; floor.renderOrder = -5;
  const wall = new Mesh(new PlaneGeometry(30, 18), new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { on: { value: 1 } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 v; uniform float on; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
      void main(){ float a = exp(-dot(v / vec2(6.4, 4.6), v / vec2(6.4, 4.6))); vec3 c = mix(vec3(.30, .16, .04), vec3(.95, .56, .10), a * a) * a * .62 * on; float k = clamp(max(c.r, c.g) * 1.9, 0., 1.); gl_FragColor = vec4(c / max(k, .001) + (h(gl_FragCoord.xy) - .5) / 90., k); gl_FragColor = linearToOutputTexel(gl_FragColor); }` }));
  wall.position.set(2.2, 3.4, -7); wall.renderOrder = -9;
  scene.add(floor, wall);

  /* Two beams, from lamps above the picture */
  const beam = (x, lean, wide) => {
    const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, premultipliedAlpha: true, side: DoubleSide, uniforms: { power: { value: 1 }, t: { value: 0 } }, vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 v; uniform float power, t; float h(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
        void main(){ float down = 1. - v.y; float w = mix(.05, .5, down); float x = abs(v.x - .5) / w; float a = smoothstep(1., .1, x) * mix(.95, .12, pow(down, .7)) * smoothstep(1., .8, down); a *= .72 + .42 * n(vec2(v.x * 7. + t * .06, v.y * 3. - t * .05));
          vec3 c = max(vec3(0.), vec3(1., .78, .44) * a * .26 * power + (h(gl_FragCoord.xy) - .5) / 220.); gl_FragColor = vec4(c, c.r * .8); }` }));
    m.scale.set(wide, 12.5, 1); m.position.set(x, 5.9, -1.2); m.rotation.z = lean; m.renderOrder = 6; scene.add(m); return m;
  };
  const beams = [beam(SPOT, 0.06, 7.4), beam(-0.4, -0.1, 7)];

  const key = new DirectionalLight('#ffeccd', 3.5);
  key.position.set(-3.4, 12, 11); key.target.position.set(2, 1.5, 0); key.castShadow = true;
  key.shadow.mapSize.set(phone ? 896 : 1536, phone ? 896 : 1536); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.025; key.shadow.radius = 3;
  Object.assign(key.shadow.camera, { left: -2.6, right: 5.4, top: 6, bottom: -4, near: 4, far: 30 });
  const back = new DirectionalLight('#ffb347', 2.6); back.position.set(8, 6, -7); back.target.position.set(SPOT, 2, 0);
  const side = new DirectionalLight('#fff', 0.7); side.position.set(-8, 4, -5);
  scene.add(key, key.target, back, back.target, side, new HemisphereLight('#ffe9c8', '#4a2f12', 0.75));
  const his = contact({ power: 1.1 });
  scene.add(his);
  await breath();

  // How the cloth lies when it has settled. Worked out ahead of time, so the page doesn't have to (characters.mjs cloth).
  const threads = phone ? 30 : 42;
  const lying = fetch(`/assets/characters/cloth-${threads}.bin`).then((r) => { if (!r.ok) throw new Error('no cloth'); return r.arrayBuffer(); }).then((b) => new Int16Array(b)).catch(() => null);
  const pal = new Pal(next, phone);
  const place = new Group(); place.position.set(SPOT, 0, 0); place.add(pal.root); scene.add(place);
  const cast = KINDS;
  pal.make(cast[0]);
  let at = 0;
  const become = (kind) => { pal.wear(kind); pal.tint(COLORS[TINT[kind]], true); pal.feel(kind === 'gym' ? 'bold' : kind === 'paint' ? 'chill' : 'cheerful'); };
  become(cast[at]);
  await breath();

  const cloth = new Cloth(threads, 7.7, phone ? 6 : 9);
  const satin = new MeshPhysicalMaterial({ color: '#f79c00', roughness: 0.42, side: DoubleSide, sheen: 0.5, sheenColor: new Color('#ffc65c'), sheenRoughness: 0.3, bumpMap: grit(next, 0.5, [40, 40]), bumpScale: 0.25, envMapIntensity: 0.9 });
  const sheet = new Mesh(cloth.geo, satin); sheet.castShadow = sheet.receiveShadow = true; sheet.frustumCulled = false;
  place.add(sheet);
  const over = cloth.over;
  /* It has already settled by the time anyone sees it. */
  cloth.lay(4.2, 0.62);
  const flat = await lying;
  if (flat && flat.length === cloth.p.length) { for (let i = 0; i < flat.length; i += 1) cloth.p[i] = cloth.q[i] = flat[i] / 4096; } else for (let i = 0; i < 110; i += 1) { cloth.step(1 / 60); if (i % (phone ? 5 : 8) === 0) await breath(); }
  cloth.show();

  el.prepend(canvas);
  /** covered, off (the cloth is on its way up), out (somebody is standing there), on (the cloth is on its way down) */
  let part = 'covered';
  let t = 0;
  let stir = 0;
  let nudge = 1.2;
  let asked = 0; // 1: they want to see the next one. 2: he is about to snap.
  let swapped = false;
  let first = true;
  const say = (name, detail) => el.dispatchEvent(new CustomEvent(name, { detail }));
  pal.root.visible = false;

  const pull = () => {
    if (part !== 'covered') return;
    part = 'off'; t = 0; pal.root.visible = true; pal.root.scale.setScalar(0.7); over.a = 1.42; over.h = 3.8;
    cloth.grab((s) => [1.1 * s + 5.5 * s * s, 25 * s * s + 0.6 * s, -2.4 * s]);
    pal.act('cheer', 1.7); pal.hop(1.1); pal.turn = -Math.PI * 2; pal.turnV = 9;
    say('unveil:out', { kind: pal.kind, name: NAMES[pal.kind], color: TINT[pal.kind] });
  };
  const cover = () => { if (part !== 'out') return; part = 'on'; t = 0; sheet.visible = true; over.a = 1.5; over.h = 3.6; cloth.lay(8.4, next() * 1.2); pal.act('shy', 3); say('unveil:on', {}); };
  /** Flare does it: he looks, he snaps, and off it comes on the snap. */
  const ask = () => {
    if (part === 'out') { cover(); asked = 1; return; }
    if (part !== 'covered' || asked === 2) return;
    asked = 2; first = false;
    const s = mark.stage;
    if (!s || !s.snap) { pull(); return; }
    let done = false;
    const go = () => { if (done) return; done = true; host.removeEventListener('cue:clap', go); pull(); };
    host.addEventListener('cue:clap', go);
    s.snap(); setTimeout(go, 1100);
  };
  const near = (e) => { const r = canvas.getBoundingClientRect(); const [x, y] = mark.spot(place.position.clone().setY(1.9)); return Math.hypot(e.clientX - r.left - x, (e.clientY - r.top - y) * 0.8) < mark.unit * 2.1; };
  const tap = (e) => { if (!near(e)) return; if (part === 'out' && t > 0.8) { pal.hop(1); pal.act(['wave', 'dance', 'cheer'][Math.floor(next() * 3)], 1.8); } else if (part === 'covered') ask(); };
  const eye = [0, 0];
  const over2 = (e) => { canvas.style.cursor = near(e) ? 'pointer' : ''; const r = canvas.getBoundingClientRect(); const [x, y] = mark.spot(place.position.clone().setY(2.6)); eye[0] = clamp((e.clientX - r.left - x) / 420, -1, 1); eye[1] = clamp(-(e.clientY - r.top - y) / 420, -1, 1); eye[2] = performance.now(); };
  canvas.addEventListener('click', tap);
  el.addEventListener('pointermove', over2, { passive: true });
  el.addEventListener('unveil:ask', ask);

  // The others are made one at a time while the first one is having a look around
  let later = 1; let gap = 1.5;
  return {
    scene, camera, cap: phone ? 1.6 : 1.6, exposure: 1.0,
    // The lamps are always above the picture, however tall it is
    size() { mark.size(); const high = Math.max(12.5, mark.view.top + 3.4); beams.forEach((b) => { b.scale.y = high; b.position.y = high / 2 - 0.35; }); },
    tick(dt, now) {
      t += dt;
      if (later < cast.length && part === 'out') { gap -= dt; if (gap < 0) { gap = 0.5; pal.make(cast[later]); later += 1; } }
      beams.forEach((b, i) => { b.material.uniforms.t.value = now + i * 40; });
      if (part === 'covered') {
        pal.root.visible = false;
        // Whoever is under there can't keep still
        nudge -= dt; if (nudge < 0) { nudge = 2.2 + next() * 2; stir = 1; }
        if (stir > 0) { stir = Math.max(0, stir - dt * 0.9); const k = Math.sin(stir * 26) * stir; over.x = k * 0.24; over.h = 3.6 + Math.abs(k) * 0.16; cloth.move(dt); }
        if (first && t > 1.5 && mark.stage && !document.documentElement.classList.contains('cx-lock')) ask();
        if (asked === 1 && t > 0.35) ask();
      } else if (part === 'off') {
        // Small at first, so nothing of theirs pokes through the cloth on its way up
        const up = clamp((t - 0.12) / 0.62); pal.root.scale.setScalar(up >= 1 ? 1 : 1 - 0.3 * Math.exp(-up * 5.2) * Math.cos(up * 9));
        if (t > 0.24) over.on = false;
        cloth.move(dt);
        if (t > 1.05) { sheet.visible = false; part = 'out'; t = 0; asked = 0; pal.root.scale.setScalar(1); }
      } else if (part === 'on') {
        cloth.move(dt);
        if (t > 0.62) { pal.root.visible = false; if (!swapped) { swapped = true; at = (at + 1) % cast.length; become(cast[at]); } }
        if (t > 1.5) { part = 'covered'; t = 0; nudge = 0.1; swapped = false; }
      }
      if (pal.root.visible) pal.step(dt, now, performance.now() - (eye[2] || 0) < 3500 ? eye : [-0.55, 0.12]);
      his.material.uniforms.up.value = mark.hold();
      wall.material.uniforms.on.value = 0.94 + Math.sin(now * 0.7) * 0.06;
      return true;
    },
    off() { mark.off(); canvas.removeEventListener('click', tap); el.removeEventListener('pointermove', over2); el.removeEventListener('unveil:ask', ask); },
    peak() { pal.root.visible = true; },
    pal, cloth, ask, state: () => part, set: (k) => { become(k); },
  };
}
