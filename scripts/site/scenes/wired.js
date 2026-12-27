/**
 * On the job: the visitor's own character, plugged into the things a business runs on. Something happens in one of them, the
 * news runs down the cable to the character, who reacts and says what it means, and then goes and gets the rest done.
 * What is said and done is on the page (js/branding.js), which hears about every step from here with wired:step.
 */
import { AdditiveBlending, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, ExtrudeGeometry, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Shape, ShadowMaterial, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { COLORS, Pal } from './cast.js';
import { FONT, fuse, paint, put, type } from './kit.js';
import { clamp, dice, mix, smooth } from './mark.js';

const FOV = 22;
/** Everything a character can be plugged into here, from the left of the picture to the right. */
export const APPS = ['site', 'calendar', 'mail', 'pay', 'stock', 'reviews'];
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const o = new Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; return o; };
const slab = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 3, r);
/** A rounded plate with a picture on the front of it. */
const plate = (w, h, x, y, z, mat) => { const o = new Mesh(new PlaneGeometry(w, h), mat); o.position.set(x, y, z); o.renderOrder = 1; return o; };

/* ——— The six of them, about one and a half units wide, each a thing you could pick up ——— */
const THINGS = {
  site(m) {
    const g = new Group();
    g.add(mesh(slab(1.72, 1.26, 0.16, 0.07), m.white), mesh(slab(1.72, 0.3, 0.18, 0.07), m.dye, 0, 0.5, 0.01));
    for (let i = 0; i < 3; i += 1) g.add(mesh(new CylinderGeometry(0.045, 0.045, 0.03, 14).rotateX(Math.PI / 2), m.white, -0.7 + i * 0.13, 0.5, 0.11));
    g.add(mesh(slab(0.6, 0.62, 0.06, 0.05), m.dye, 0.42, -0.14, 0.1), mesh(slab(0.62, 0.13, 0.05, 0.03), m.ink, -0.4, 0.1, 0.1), mesh(slab(0.5, 0.08, 0.05, 0.03), m.gray, -0.46, -0.12, 0.1), mesh(slab(0.42, 0.2, 0.06, 0.07), m.gold, -0.5, -0.38, 0.1));
    return g;
  },
  calendar(m) {
    const g = new Group();
    g.add(mesh(slab(1.34, 1.34, 0.18, 0.09), m.white), mesh(slab(1.34, 0.4, 0.2, 0.09), m.red, 0, 0.47, 0.01));
    for (const x of [-0.36, 0.36]) g.add(mesh(new TorusGeometry(0.1, 0.035, 8, 18), m.ink, x, 0.68, 0.04).rotateY(Math.PI / 2));
    for (let j = 0; j < 3; j += 1) for (let i = 0; i < 4; i += 1) g.add(mesh(slab(0.19, 0.19, 0.05, 0.04), j === 1 && i === 2 ? m.gold : m.gray, -0.42 + i * 0.28, 0.08 - j * 0.27, 0.1));
    return g;
  },
  mail(m) {
    const g = new Group();
    g.add(mesh(slab(1.66, 1.12, 0.18, 0.08), m.white));
    const flap = new Shape([new Vector2(-0.78, 0.5), new Vector2(0.78, 0.5), new Vector2(0.06, -0.1), new Vector2(-0.06, -0.1)]);
    g.add(mesh(new ExtrudeGeometry(flap, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 }), m.cream, 0, 0, 0.09), mesh(new CylinderGeometry(0.17, 0.17, 0.07, 26).rotateX(Math.PI / 2), m.dye, 0, -0.08, 0.17));
    return g;
  },
  pay(m) {
    const g = new Group();
    const back = mesh(slab(1.6, 1.02, 0.07, 0.03), m.gold, 0.14, 0.18, -0.12); back.rotation.z = 0.16; const card = new Group(); card.rotation.z = -0.1; card.position.set(-0.04, -0.08, 0.06);
    card.add(mesh(slab(1.6, 1.02, 0.07, 0.03), m.dye), mesh(slab(0.3, 0.24, 0.03, 0.04), m.gold, -0.5, 0.12, 0.04), mesh(slab(0.72, 0.09, 0.02, 0.01), m.white, -0.29, -0.28, 0.04), mesh(slab(0.3, 0.09, 0.02, 0.01), m.white, 0.5, -0.28, 0.04));
    g.add(back, card);
    return g;
  },
  stock(m) {
    const g = new Group(); const b = new Group(); b.rotation.set(0.16, -0.5, 0);
    b.add(mesh(slab(1.16, 0.98, 1.0, 0.035), m.box), mesh(slab(0.24, 1.0, 1.02, 0.01), m.cream), mesh(slab(0.4, 0.3, 0.02, 0.01), m.white, 0.32, -0.2, 0.51)); g.add(b);
    return g;
  },
  reviews(m) {
    const g = new Group(); const pts = []; for (let i = 0; i < 10; i += 1) { const a = (i / 10) * Math.PI * 2; const r = i % 2 ? 0.42 : 0.86; pts.push(new Vector2(Math.sin(a) * r, Math.cos(a) * r)); }
    g.add(mesh(new ExtrudeGeometry(new Shape(pts), { depth: 0.14, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 4 }), m.gold, 0, 0, -0.07));
    return g;
  },
};

export default async function wired({ el, canvas, phone, env, breath, wake }) {
  const next = dice(21);
  const box = el.querySelector('.br-job__stage');
  const scene = new Scene(); scene.environment = env; scene.environmentIntensity = 0.55;
  const camera = new PerspectiveCamera(FOV, 1, 1, 70);
  await type();
  const look = /** @type {any} */ (el).cfLook || { kind: 'coffee', color: 'teal', trim: '#1f1c19', on: {}, mood: 'cheerful', name: 'Perk', logo: null };

  const std = (o) => new MeshStandardMaterial(o); const gloss = (o) => (phone ? std({ ...o, roughness: o.roughness * 0.8 }) : new MeshPhysicalMaterial({ ...o, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
  const m = { white: gloss({ color: '#fffaf1', roughness: 0.45 }), cream: std({ color: '#efe3cc', roughness: 0.7 }), gray: std({ color: '#d8cfbe', roughness: 0.7 }), ink: std({ color: '#25201a', roughness: 0.5 }), gold: gloss({ color: '#ffb200', roughness: 0.32 }), red: gloss({ color: '#e5402f', roughness: 0.4 }), box: std({ color: '#c9955a', roughness: 0.8 }), dye: gloss({ color: '#12a5a0', roughness: 0.36 }), pad: std({ color: '#231d16', roughness: 0.5 }), green: gloss({ color: '#25a862', roughness: 0.35 }) };
  const tone = new Color(COLORS.teal); const toneGoal = tone.clone();

  /* The little stage in the middle, with a ring of light around it */
  const stand = new Group(); scene.add(stand);
  const TOP = 0.34;
  const glow = new MeshBasicMaterial({ color: '#12a5a0', toneMapped: false });
  stand.add(mesh(new CylinderGeometry(2.0, 2.16, TOP, phone ? 48 : 72), m.pad, 0, TOP / 2, 0));
  const ring = new Mesh(new TorusGeometry(2.03, 0.045, 8, phone ? 64 : 96), glow); ring.rotation.x = -Math.PI / 2; ring.position.y = TOP; stand.add(ring);
  /* A wave of light that runs out over the floor when news arrives or goes out */
  const wave = new Mesh(new PlaneGeometry(22, 22), new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { t: { value: 9 }, tone: { value: tone } }, vertexShader: 'varying vec2 v; void main(){ v = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 v; uniform float t; uniform vec3 tone; void main(){ float r = length(v); float d = r - 2. - t * 7.; float a = exp(-d * d * 5.) * exp(-t * 2.4) * smoothstep(2., 2.3, r); float rest = exp(-(r - 2.) * .75) * smoothstep(1.9, 2.1, r) * .34; gl_FragColor = vec4(tone, min(1., a * .9 + rest)); }' }));
  wave.rotation.x = -Math.PI / 2; wave.position.y = 0.02; scene.add(wave);
  const ground = new Mesh(new PlaneGeometry(40, 40), new ShadowMaterial({ opacity: 0.42 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; ground.position.y = 0.01; scene.add(ground);
  await breath();

  const pal = new Pal(next, phone); pal.root.position.y = TOP; stand.add(pal.root);
  await breath();

  /* The six things, each floating over a pad with a cable to the middle */
  const tick = new Shape([new Vector2(-0.16, 0.0), new Vector2(-0.05, -0.13), new Vector2(0.18, 0.13), new Vector2(0.12, 0.18), new Vector2(-0.055, -0.03), new Vector2(-0.11, 0.05)]);
  const tickGeo = new ExtrudeGeometry(tick, { depth: 0.04, bevelEnabled: false });
  const padGeo = new CylinderGeometry(0.62, 0.7, 0.14, 40); const rimGeo = new TorusGeometry(0.63, 0.03, 6, 44);
  const cord = () => new ShaderMaterial({ uniforms: { at: { value: -1 }, tone: { value: tone }, on: { value: 0 } }, vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; varying vec3 vN; uniform float at, on; uniform vec3 tone;
      void main(){ float l = .35 + .65 * max(0., dot(normalize(vN), normalize(vec3(-.4, .8, .5)))); vec3 c = vec3(.17, .145, .115) * l + tone * .16; float d = vUv.x - at; float head = exp(-d * d * 900.); float tail = smoothstep(0., .02, -d) * exp(d * 7.) * step(at, 1.05);
        c += (tone * 1.5 + .25) * tail * on + vec3(1., .96, .85) * head * on * 1.6; gl_FragColor = vec4(c, 1.); gl_FragColor = linearToOutputTexel(gl_FragColor); }` });
  const apps = [];
  for (const name of APPS) {
    const g = new Group(); const thing = fuse(THINGS[name](m)); const lift = new Group(); lift.add(thing); g.add(lift);
    const rim = new Mesh(rimGeo, new MeshBasicMaterial({ color: '#3a3026', toneMapped: false })); rim.rotation.x = -Math.PI / 2; rim.position.y = -0.98;
    const pad = mesh(padGeo, m.pad, 0, -1.06, 0); g.add(pad, rim);
    const badge = new Group(); badge.add(mesh(new CylinderGeometry(0.3, 0.3, 0.1, 30).rotateX(Math.PI / 2), m.green), mesh(tickGeo, m.white, 0, 0, 0.06)); badge.position.set(0.66, 0.6, 0.34); badge.scale.setScalar(0.001); g.add(badge);
    const line = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, 0, 0), new Vector3(1, 0, 0)]), 2, 0.05, 6), cord()); line.frustumCulled = false; scene.add(line);
    scene.add(g); apps.push({ name, g, lift, thing, rim, badge, line, pop: 9, done: 0, doneGoal: 0, lit: 0, base: new Vector3(), k: 1, turn: 0, size: 1 });
    await breath();
  }
  const by = Object.fromEntries(apps.map((a) => [a.name, a]));

  const key = new DirectionalLight('#fff1dc', 3.1); key.position.set(-6, 11, 11); key.castShadow = true;
  key.shadow.mapSize.set(phone ? 896 : 1536, phone ? 896 : 1536); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.024; key.shadow.radius = 3; Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -4, near: 4, far: 32 });
  const rimLight = new DirectionalLight('#ffd08a', 2.0); rimLight.position.set(7, 6, -7); const cool = new DirectionalLight('#cfe0ff', 0.9); cool.position.set(-8, 4, -5);
  scene.add(key, rimLight, cool, new HemisphereLight('#fff3e0', '#2b2118', 0.8));

  /* Who is on the job: whoever was made further up the page */
  const board = paint(512, 320, () => {}); let own = null;
  const dressed = (v, first) => {
    if (first || v.kind !== pal.kind) { pal.wear(v.kind); if (!first) { pal.act('cheer', 1.4); pal.hop(0.8); born = 0; } }
    pal.tint(COLORS[v.color], first); toneGoal.set(COLORS[v.color]); if (first) tone.copy(toneGoal);
    pal.wash(v.trim); pal.dress({ hat: 'none', eyes: 'none', outfit: 'none', hand: 'none', ...v.on }); if (first || v.mood !== mood) { mood = v.mood; pal.feel(v.mood); }
    const c = /** @type {HTMLCanvasElement} */ (board.image).getContext('2d'); c.clearRect(0, 0, 512, 320); let size = 190; c.font = `800 ${size}px ${FONT}`; const wide = c.measureText(v.name).width; if (wide > 470) size *= 470 / wide; c.font = `800 ${size}px ${FONT}`; c.fillStyle = '#1b1815'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(v.name, 256, 172); board.needsUpdate = true; pal.named(board, 1.6);
    if (first || (v.logo && v.logo.canvas) !== pic) { pic = v.logo ? v.logo.canvas : null; own?.dispose(); own = null; if (pic) { own = new CanvasTexture(pic); own.colorSpace = SRGBColorSpace; own.anisotropy = 8; } pal.logo(own, v.logo ? v.logo.aspect : 1); }
  };
  let mood = ''; let pic = null; let born = 9;
  dressed(look, true);
  await breath();

  box.prepend(canvas);
  /** The job being done: what happened, how long ago, and what has been said about it so far. */
  let job = null; let t = 0; let told = -1; let gaze = [0, 0]; let waveAt = 9;
  const tell = (n) => { if (n <= told) return; told = n; el.dispatchEvent(new CustomEvent('wired:step', { detail: { n, id: job ? job.id : null } })); };
  const go = (e) => { job = e.detail; t = 0; told = -1; apps.forEach((a) => { a.doneGoal = 0; a.line.material.uniforms.at.value = -1; a.line.material.uniforms.on.value = 0; }); if (by[job.from]) by[job.from].pop = 0; tell(0); wake(); };
  const relook = (e) => { dressed(e.detail, false); wake(); };
  el.addEventListener('wired:go', go); el.addEventListener('wired:look', relook);

  /* Tap one of the things, or the character */
  const spot = new Vector3();
  const under = (e) => { const r = canvas.getBoundingClientRect(); const x = e.clientX - r.left; const y = e.clientY - r.top; let best = null; let d = 1e9; for (const a of apps) { spot.copy(a.g.position).project(camera); const q = Math.hypot((spot.x * 0.5 + 0.5) * r.width - x, (0.5 - spot.y * 0.5) * r.height - y); if (q < d) { d = q; best = a; } } spot.set(0, 2.4, 0).project(camera); if (Math.hypot((spot.x * 0.5 + 0.5) * r.width - x, ((0.5 - spot.y * 0.5) * r.height - y) * 0.7) < r.height * 0.16) return pal; return d < r.height * 0.1 ? best : null; };
  const tap = (e) => { const hit = under(e); if (hit === pal) { pal.hop(1); pal.act(['wave', 'cheer', 'dance'][Math.floor(next() * 3)], 1.7); } else if (hit) { hit.pop = 0; el.dispatchEvent(new CustomEvent('wired:tap', { detail: { name: hit.name } })); } };
  const mouse = [0, 0, 0]; const over = (e) => { const r = canvas.getBoundingClientRect(); mouse[0] = clamp((e.clientX - r.left - r.width / 2) / 420, -1, 1); mouse[1] = clamp(-(e.clientY - r.top - r.height * 0.5) / 420, -1, 1); mouse[2] = performance.now(); if (e.pointerType === 'mouse') canvas.style.cursor = under(e) ? 'pointer' : ''; };
  canvas.addEventListener('click', tap); box.addEventListener('pointermove', over, { passive: true });

  const lean = [0, 0]; const A = new Color(); const DIM = new Color('#3a3026');
  return {
    scene, camera, cap: phone ? 1.6 : 1.6, exposure: 1.05, watch: canvas, textures: [board],
    size(w, h) {
      const a = w / h; const tall = a < 1.05; this.tall = tall;
      // Side by side they fan out behind. On a phone they climb up both sides.
      apps.forEach((o, i) => {
        const s = i < 3 ? -1 : 1; const j = i < 3 ? i : 5 - i; // 0 outside, 2 inside
        if (tall) { o.base.set(s * (2.75 - (j === 2 ? 0.55 : 0)), [1.35, 3.55, 5.55][j], [0.2, -0.9, -1.7][j]); o.size = 0.86; o.turn = -s * 0.32; }
        else { const wide = clamp((a - 1.05) / 0.7); o.base.set(s * mix([3.6, 3.55, 2.3][j], [5.5, 4.35, 2.5][j], wide), [1.2, 3.35, 5.0][j], [0.5, -1.3, -2.6][j]); o.size = 1; o.turn = -s * [0.42, 0.3, 0.16][j]; }
        // Its cable hangs down behind it and runs across the floor to the middle
        const p = o.base; const ang = Math.atan2(p.x, p.z + 3.4); const end = new Vector3(Math.sin(ang) * 2.1, 0.12, Math.cos(ang) * 2.1 - 0.2); if (j === 2) end.set(s * 1.2, 0.12, -1.7);
        const y0 = p.y - 1.12 * o.size; const curve = new CatmullRomCurve3([new Vector3(p.x, y0, p.z), new Vector3(p.x + s * 0.12, y0 * 0.5 + 0.06, p.z - 0.05), new Vector3(p.x * 0.9, 0.1, p.z + 0.02), new Vector3(mix(p.x, end.x, 0.55), 0.07, mix(p.z, end.z, 0.5) + 0.12), end]);
        o.line.geometry.dispose(); o.line.geometry = new TubeGeometry(curve, phone ? 40 : 60, 0.055, 6);
        o.g.scale.setScalar(o.size);
      });
      const tan = Math.tan((FOV * Math.PI) / 360); const need = tall ? Math.max(8.2 / 2 / tan, 7.5 / 2 / tan / a) : Math.max(7.7 / 2 / tan, mix(9.6, 13.6, clamp((a - 1.05) / 0.7)) / 2 / tan / a);
      this.d = need; camera.aspect = a; camera.updateProjectionMatrix();
    },
    tick(dt, now) {
      t += dt; born += dt; waveAt += dt;
      tone.lerp(toneGoal, 1 - Math.exp(-dt * 6)); m.dye.color.copy(tone);
      /* What is going on */
      if (job) {
        const src = by[job.from]; const inn = clamp((t - 0.25) / 0.85); const U = src.line.material.uniforms;
        if (inn > 0 && inn < 1) { U.on.value = 1; U.at.value = inn * 1.05; } else if (t > 1.1 && t < 1.7) U.on.value = Math.max(0, 1 - (t - 1.1) * 3);
        if (t > 1.05 && told < 1) { tell(1); waveAt = 0; pal.act(job.move || 'cheer', 1.7); pal.hop(job.move === 'shy' ? 0.35 : 0.75); }
        job.to.forEach((name, i) => {
          const o = by[name]; const from = 2.35 + i * 0.75; const out = clamp((t - from) / 0.75); const V = o.line.material.uniforms;
          if (out > 0 && out < 1) { V.on.value = 1; V.at.value = 1.05 - out * 1.05; } else if (out >= 1 && o.doneGoal === 0) { o.doneGoal = 1; o.pop = 0; V.on.value = 0; tell(2 + i); }
        });
        if (t > 2.3 && !job.off) { job.off = true; pal.act('present', 2.1); waveAt = 0; }
        if (t > 5.4 + job.to.length * 0.75 && told < 9) tell(9);
      }
      /* Where the eyes go: to whatever is happening, or to the visitor */
      let to = [Math.sin(now * 0.4) * 0.25, 0.05];
      if (job && t < 4.6) { const o = t < 1.3 ? by[job.from] : by[job.to[Math.min(job.to.length - 1, Math.max(0, Math.floor((t - 2.1) / 0.75)))]]; if (t < 1.3 || t > 2.1) to = [clamp(o.g.position.x / 4, -1, 1), clamp((o.g.position.y - 2.8) / 3, -1, 1)]; } else if (performance.now() - mouse[2] < 3000) to = mouse;
      gaze = to;
      const grown = born > 1.2 ? 1 : 1 - Math.exp(-born * 7) * Math.cos(born * 17) * 0.35; pal.root.scale.set(2 - Math.max(0.7, grown), grown, 2 - Math.max(0.7, grown));
      pal.step(dt, now, gaze);
      glow.color.copy(tone).multiplyScalar(1.15 + Math.exp(-waveAt * 2.6) * 1.5); wave.material.uniforms.t.value = waveAt;
      for (const [i, o] of apps.entries()) {
        o.pop += dt; const bob = Math.sin(now * 1.15 + i * 1.3) * 0.07; const k = o.pop < 1.1 ? Math.exp(-o.pop * 4.2) * Math.sin(o.pop * 15) * 0.3 : 0;
        o.g.position.set(o.base.x, o.base.y, o.base.z); o.lift.position.y = bob + Math.max(0, k) * 0.9; o.lift.scale.setScalar(1 + k * 0.55);
        o.lift.rotation.set(0, o.turn + Math.sin(now * 0.7 + i) * 0.1 + (o.pop < 0.9 ? smooth(0, 0.9, o.pop) * Math.PI * 2 : 0), 0);
        const busy = job && ((o.name === job.from && t < 2.4) || (job.to.includes(o.name) && o.doneGoal)); o.lit += ((busy ? 1 : 0) - o.lit) * (1 - Math.exp(-dt * 8)); o.rim.material.color.copy(DIM).lerp(A.copy(tone).multiplyScalar(1.6), o.lit);
        o.done += (o.doneGoal - o.done) * (1 - Math.exp(-dt * 11)); o.badge.scale.setScalar(Math.max(0.001, o.done * (1 + (o.pop < 0.5 ? Math.sin(o.pop * 6.28) * 0.25 : 0)))); o.badge.visible = o.done > 0.02;
      }
      const f = performance.now() - mouse[2] < 6000 && !phone ? 1 : 0; lean[0] += (mouse[0] * f - lean[0]) * (1 - Math.exp(-dt * 2.4)); lean[1] += (mouse[1] * f - lean[1]) * (1 - Math.exp(-dt * 2.4));
      const cy = this.tall ? 3.0 : 2.5; camera.position.set(lean[0] * 1.3 + Math.sin(now * 0.23) * 0.25, cy + this.d * 0.13 + lean[1] * 0.5, this.d); camera.lookAt(0, cy, -0.4);
      return true;
    },
    peak() { apps.forEach((o) => { o.badge.visible = true; }); },
    off() { el.removeEventListener('wired:go', go); el.removeEventListener('wired:look', relook); canvas.removeEventListener('click', tap); box.removeEventListener('pointermove', over); own?.dispose(); },
    pal, apps,
  };
}
