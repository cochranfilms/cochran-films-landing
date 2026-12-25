/**
 * The print drop. A little event printer on a gold table. Snap one, and a real photo slides out, falls and settles on
 * the pile. Pick prints up, toss them, or tap one to look at it and turn it over.
 * Everything that moves is worked out here by hand: gravity, air under the paper, a bounce and a rub.
 */
import { BoxGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Euler, Group, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NoBlending, PerspectiveCamera, Plane, PlaneGeometry, Quaternion, Raycaster, RGBADepthPacking, Scene, ShaderMaterial, SRGBColorSpace, UniformsLib, UniformsUtils, Vector2, Vector3 } from 'three';
import { SHOTS } from './shots.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const W = 1.62;
const H = 1.08;
const MOST = 8;
const SLOT = { y: 0.62, z: 0.44 };
const DIR = '/assets/prints/';
/** How many are kept ready, so the next one never has to be waited for. */
const AHEAD = 3;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
const FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0));
const UP = new Vector3(0, 1, 0);

const BEND = `uniform vec4 bend; // curl along, curl across, droop, where the slot holds it
  float rise(vec2 p){ float d = max(0., bend.w - p.y); return bend.x * p.y * p.y + bend.y * p.x * p.x + bend.x * .45 * p.x * p.y - bend.z * d * d; }`;

/** One print's paper: its true colors, the light on its gloss, and whatever shadow falls on it. */
function paper(front, back) {
  // The whole picture, whatever its shape, with white paper around it. Nothing is ever cut off.
  const r = front.image.width / front.image.height;
  const h = Math.min(H - 0.074, (W - 0.11) / r);
  const bend = { value: { x: 0.05, y: 0.02, z: 0, w: 9 } };
  const m = new ShaderMaterial({
    side: DoubleSide, lights: true, transparent: true, toneMapped: false,
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), front: { value: front }, frame: { value: new Vector2((h * r) / W, h / H) }, back: { value: back }, bend, fade: { value: 1 }, flash: { value: 0 }, near: { value: 0 } },
    vertexShader: `#include <common>
      #include <shadowmap_pars_vertex>
      ${BEND} varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vUv = uv; vec3 q = position; q.z += rise(q.xy); float e = .02; vec3 objectNormal = normalize(vec3(rise(position.xy) - rise(position.xy + vec2(e, 0.)), rise(position.xy) - rise(position.xy + vec2(0., e)), e));
        vec3 transformedNormal = normalMatrix * objectNormal; vec4 worldPosition = modelMatrix * vec4(q, 1.); vW = worldPosition.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); gl_Position = projectionMatrix * viewMatrix * worldPosition;
        #include <shadowmap_vertex>
      }`,
    fragmentShader: `#include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      uniform sampler2D front; uniform vec2 frame; uniform sampler2D back; uniform float fade; uniform float flash; uniform float near; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ bool f = gl_FrontFacing; vec3 n = normalize(vN) * (f ? 1. : -1.); vec3 v = normalize(cameraPosition - vW); vec3 r = reflect(-v, n);
        vec2 u = (vUv - .5) / frame + .5; vec2 in2 = min(u, 1. - u) / max(fwidth(u), vec2(1e-5)); vec3 shot = mix(vec3(1., .983, .941), texture2D(front, u).rgb, clamp(min(in2.x, in2.y) + .5, 0., 1.));
        vec3 c = f ? shot : texture2D(back, vec2(1. - vUv.x, vUv.y)).rgb; float s = mix(getShadowMask(), 1., near);
        c *= mix(vec3(.60, .54, .46), vec3(1.), s) * mix(.86, 1., clamp(dot(n, normalize(vec3(-.3, .9, .35))) * .5 + .62, 0., 1.));
        float lamp = smoothstep(.30, .02, abs(r.x + .28)) * smoothstep(.35, .9, r.y) * smoothstep(-.55, .1, r.z) ; float sky = pow(1. - max(dot(n, v), 0.), 4.);
        c += (f ? 1. : .3) * s * (lamp * .16 + sky * .22) * vec3(1., .96, .88); c += flash * .35;
        gl_FragColor = vec4(c, fade);
        #include <colorspace_fragment>
      }`,
  });
  const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide });
  depth.onBeforeCompile = (s) => { s.uniforms.bend = bend; s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${BEND}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.z += rise(position.xy);'); };
  depth.customProgramCacheKey = () => 'paper';
  return { m, depth, bend: bend.value };
}

export default async function prints({ el, canvas, picture, renderer, env, phone, wake, rest }) {
  /* A shuffled deck. Every photo comes out once before any comes out again, and never while it is still on the table. */
  let deck = [];
  const recent = [];
  const deal = () => {
    if (!deck.length) { deck = SHOTS.filter((n) => !recent.includes(n)); for (let i = deck.length - 1; i > 0; i -= 1) { const k = Math.floor(Math.random() * (i + 1)); [deck[i], deck[k]] = [deck[k], deck[i]]; } }
    const n = /** @type {string} */ (deck.pop());
    recent.push(n);
    if (recent.length > MOST + AHEAD * 2) recent.shift();
    return n;
  };
  /** @type {import('three').Texture[]} */
  const ready = [];
  let coming = 0;
  let missed = 0;
  let closed = false;
  async function fetchOne() {
    coming += 1;
    try {
      const t = await picture(`${DIR}${deal()}.webp`, { width: phone ? 810 : 0 });
      t.anisotropy = 8;
      await rest();
      if (closed) return;
      renderer.initTexture(t);
      ready.push(t);
      missed = 0;
    } catch { missed += 1; } finally { coming -= 1; }
  }
  /** Keeps a few ready. A connection that keeps failing gets asked less often. */
  function fill() {
    if (closed) return;
    const need = AHEAD - ready.length - coming;
    for (let i = 0; i < need; i += 1) fetchOne().then(() => { wake(); if (missed) setTimeout(fill, 1500 * Math.min(6, missed)); });
  }
  await Promise.all(Array.from({ length: AHEAD }, fetchOne));
  if (!ready.length) throw new Error('no photos');
  const logo = await createImageBitmap(await (await fetch('/assets/brand/logo-black.webp')).blob());
  const badge = await picture('/assets/brand/logo-white.webp');
  const TX = phone ? 512 : 768;
  const TY = Math.round(TX / 1.5);
  const card = (draw) => { const c = document.createElement('canvas'); c.width = TX; c.height = TY; const g = c.getContext('2d'); g.fillStyle = '#fffdf8'; g.fillRect(0, 0, TX, TY); draw(g); const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return t; };
  const reverse = card((g) => {
    g.save();
    g.fillStyle = 'rgba(18,16,11,.055)';
    g.font = `800 ${TX * 0.034}px Poppins, Arial, sans-serif`;
    g.translate(TX / 2, TY / 2); g.rotate(-0.42);
    for (let r = -9; r <= 9; r += 1) for (let c = -4; c <= 4; c += 1) g.fillText('COCHRAN FILMS', c * TX * 0.36 + (r % 2 ? TX * 0.18 : 0), r * TX * 0.082);
    g.restore();
    const lw = TX * 0.5; const lh = (lw * logo.height) / logo.width;
    g.fillStyle = '#fffdf8'; g.fillRect((TX - lw) / 2 - TX * 0.05, (TY - lh) / 2 - TX * 0.035, lw + TX * 0.1, lh + TX * 0.07);
    g.drawImage(logo, (TX - lw) / 2, (TY - lh) / 2, lw, lh);
  });

  const scene = new Scene();
  scene.environment = env;
  const camera = new PerspectiveCamera(28, 1.33, 0.1, 60);
  const key = new DirectionalLight(0xfff0d8, 2.6);
  key.position.set(-3.4, 6.4, 3.6);
  key.target.position.set(0, 0, 1);
  key.castShadow = true;
  key.shadow.mapSize.set(phone ? 768 : 1024, phone ? 768 : 1024);
  Object.assign(key.shadow.camera, { left: -4.4, right: 4.4, top: 4, bottom: -4, near: 1, far: 16 });
  key.shadow.radius = 5;
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.01;
  scene.add(key, key.target);
  const pop = new DirectionalLight(0xffffff, 0);
  pop.position.set(0, 3, 6);
  scene.add(pop);

  /* The table is the page itself: only the shadows and the light that fall on it are drawn, so there is no box around the printer.
     Every color is worked out against the page's gold and then turned into something to lay over it. */
  const table = new Mesh(new PlaneGeometry(40, 40), new ShaderMaterial({
    lights: true, toneMapped: false, blending: NoBlending,
    uniforms: { ...UniformsUtils.clone(UniformsLib.lights), flash: { value: 0 }, slot: { value: 0 } },
    vertexShader: '#include <common>\n#include <shadowmap_pars_vertex>\nvarying vec3 vW; varying vec4 vC; void main(){ vec3 objectNormal = vec3(0.,0.,1.); vec3 transformedNormal = normalMatrix * objectNormal; vec4 worldPosition = modelMatrix * vec4(position,1.); vW = worldPosition.xyz; gl_Position = projectionMatrix * viewMatrix * worldPosition; vC = gl_Position;\n#include <shadowmap_vertex>\n}',
    fragmentShader: `#include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>
      #include <shadowmask_pars_fragment>
      varying vec3 vW; varying vec4 vC; uniform float flash; uniform float slot;
      float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      void main(){ vec2 rim = 1. - abs(vC.xy / vC.w); float edge = smoothstep(0., .14, min(rim.x, rim.y));
        float s = getShadowMask(); float d = box(vW.xz - vec2(0., -.55), vec2(1.2, .92), .3); float ao = .62 * exp(-max(d, 0.) * 6.) + .2 * exp(-max(d, 0.) * 2.) * (1. - smoothstep(.3, 2.1, d));
        vec3 c = vec3(1., .4452, 0.) * mix(vec3(1.), mix(vec3(.50, .36, .26), vec3(1.), s) * (1. - ao * vec3(.8, .95, 1.)), edge);
        c += edge * slot * vec3(1., .62, .12) * .5 * exp(-length((vW.xz - vec2(0., .7)) * vec2(.8, 1.7)) * 1.6);
        c += edge * flash * .42 * exp(-dot(vW.xz - vec2(0., .5), vW.xz - vec2(0., .5)) * .28);
        gl_FragColor = vec4(min(c, vec3(1.)), 1.);
        #include <colorspace_fragment>
        vec3 o = gl_FragColor.rgb; vec3 page = vec3(1., .698, 0.);
        float a = clamp(max(1. - min(o.r, o.g / page.g), max((o.g - page.g) / (1. - page.g), o.b)), 0., 1.);
        // A grain too fine to see, so that the softest shadows end without a line
        float grain = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) - .5;
        a = a > .0008 ? clamp(a + grain / 255., 0., 1.) : 0.;
        gl_FragColor = vec4(clamp(o - page * (1. - a), 0., a), a);
      }`,
  }));
  table.rotation.x = -Math.PI / 2;
  table.receiveShadow = true;
  scene.add(table);

  /* The printer */
  const printer = new Group();
  printer.position.set(0, 0, -0.55);
  scene.add(printer);
  const part = (geo, mat, x, y, z, cast = true) => { const m = new Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; printer.add(m); return m; };
  const satin = new MeshPhysicalMaterial({ color: 0x15130f, roughness: 0.42, metalness: 0.1, clearcoat: 0.45, clearcoatRoughness: 0.28, envMapIntensity: 0.85 });
  const gloss = new MeshPhysicalMaterial({ color: 0x0a0908, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1 });
  const brass = new MeshStandardMaterial({ color: 0xffb200, roughness: 0.28, metalness: 0.9, envMapIntensity: 1.2 });
  const hollow = new MeshBasicMaterial({ color: 0x050403 });
  part(new RoundedBoxGeometry(2.42, 0.52, 1.9, 5, 0.15), satin, 0, 0.3, 0);
  part(new RoundedBoxGeometry(2.42, 0.62, 1.86, 5, 0.17), satin, 0, 0.98, -0.02);
  part(new BoxGeometry(2.2, 0.2, 1.62), hollow, 0, 0.62, -0.06, false);
  part(new RoundedBoxGeometry(1.94, 0.05, 1.3, 3, 0.024), gloss, 0, 1.3, -0.06);
  part(new RoundedBoxGeometry(2.3, 0.022, 1.88, 2, 0.01), brass, 0, 0.685, -0.02, false);
  const lip = new MeshBasicMaterial({ color: 0xffb200, toneMapped: false });
  part(new RoundedBoxGeometry(1.86, 0.026, 0.03, 2, 0.012), lip, 0, 0.555, 0.93, false);
  const eye = new MeshBasicMaterial({ color: 0xffb200, toneMapped: false });
  part(new RoundedBoxGeometry(0.16, 0.05, 0.02, 2, 0.01), eye, 0.9, 1.02, 0.915, false);
  const sign = new Mesh(new PlaneGeometry(0.78, 0.78 * (224 / 520)), new MeshBasicMaterial({ map: badge, transparent: true, toneMapped: false }));
  sign.position.set(-0.66, 1.0, 0.913);
  printer.add(sign);

  /* The paper */
  const sheet = new PlaneGeometry(W, H, 18, 12);
  const pile = [];
  let made = 0;
  let snapping = null;
  let flash = 0;
  let slotGlow = 0;
  let shown = null;
  const order = () => pile.filter((p) => p.state !== 'show' && p.state !== 'held' && p.state !== 'feed' && p.state !== 'fall');
  function print() {
    const face = /** @type {import('three').Texture} */ (ready.shift());
    fill();
    const skin = paper(face, reverse);
    const mesh = new Mesh(sheet, skin.m);
    mesh.customDepthMaterial = skin.depth;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const wide = view.wide;
    const n = made;
    const p = {
      mesh, skin, face, state: 'feed', t: 0, v: new Vector3(), at: new Vector3(0, SLOT.y, SLOT.z - H / 2), yaw: 0, spin: 0, tilt: 0, tiltV: 0, roll: 0, rollV: 0, curl: 0.05, curlV: 0, droop: 0, layer: 0, k: 0, kv: 0, flip: 0, flipV: 0, age: 0,
      // Where it is headed: a messy pile, never the same place twice in a row
      to: [Math.sin(n * 2.4 + 0.6) * (wide ? 1.15 : 0.56) + (phone ? 0.42 : wide ? 0 : 0.2), 1.62 + Math.cos(n * 1.7) * 0.34, Math.sin(n * 3.1 + 0.9) * 0.5],
    };
    made += 1;
    pile.push(p);
    scene.add(mesh);
    if (pile.length > MOST) { const old = pile.find((q) => q.state === 'rest') || pile[0]; old.state = 'gone'; old.t = 0; }
    return p;
  }
  function snap() {
    if (snapping || pile.some((p) => p.state === 'feed')) return false;
    if (shown) lower(shown);
    snapping = { t: 0 };
    flash = 1;
    wake();
    return true;
  }
  function lift(p) { if (shown && shown !== p) lower(shown); shown = p; p.state = 'show'; p.t = 0; p.flip = 0; p.flipV = 0; p.kv = 0; p.from = { at: p.at.clone(), yaw: p.yaw }; }
  function lower(p) { if (shown === p) shown = null; p.state = 'down'; p.t = 0; }
  const top = () => pile.filter((p) => p.state === 'rest').sort((a, b) => b.layer - a.layer)[0] || null;

  /* The button is a real button, and so is the way to a print from the keyboard. */
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cx-btn cx-btn--ink cx-prints__snap';
  button.textContent = 'Snap one';
  const look = document.createElement('button');
  look.type = 'button';
  look.className = 'cx-prints__look';
  look.textContent = 'Turn over the top print';
  el.append(canvas, button, look);
  // The ring around a button is for people who get there with the keyboard
  [button, look].forEach((b) => { b.addEventListener('pointerdown', () => b.classList.add('by-hand')); b.addEventListener('blur', () => b.classList.remove('by-hand')); });
  button.addEventListener('click', () => { if (snap()) { button.classList.add('is-busy'); setTimeout(() => button.classList.remove('is-busy'), 900); } });
  look.addEventListener('click', () => { if (shown) lower(shown); else { const p = top(); if (p) lift(p); } wake(); });
  look.addEventListener('keydown', (e) => {
    const push = { ArrowLeft: [-3.4, 0], ArrowRight: [3.4, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] }[e.key];
    if (push) { e.preventDefault(); if (shown) lower(shown); const p = top(); if (p) { p.state = 'fall'; p.v.set(push[0], 2.2, push[1]); p.spin = push[0] * -0.7 || 1.2; wake(); } }
    if (e.key === 'Escape' && shown) { lower(shown); wake(); }
  });

  /* Hands */
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 1, 0), -0.62);
  const spot = new Vector3();
  const aim = (e) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); };
  const under = (e) => { aim(e); const hit = ray.intersectObjects(pile.filter((p) => !['feed', 'gone'].includes(p.state)).map((p) => p.mesh))[0]; return hit ? pile.find((p) => p.mesh === hit.object) : null; };
  let hand = null;
  const down = (e) => {
    if (e.button > 0) return;
    const p = under(e);
    hand = { id: e.pointerId, p, x: e.clientX, y: e.clientY, t: performance.now(), go: false };
    if (p) wake();
  };
  const move = (e) => {
    if (!hand || hand.id !== e.pointerId) { if (e.pointerType === 'mouse') canvas.style.cursor = under(e) ? 'grab' : ''; return; }
    const { p } = hand;
    if (!p) return;
    if (!hand.go && Math.hypot(e.clientX - hand.x, e.clientY - hand.y) > 7) {
      if (p.state === 'show') { lower(p); hand.p = null; return; }
      hand.go = true;
      canvas.setPointerCapture?.(e.pointerId);
      canvas.style.cursor = 'grabbing';
      p.state = 'held';
      aim(e);
      ray.ray.intersectPlane(plane, spot);
      hand.off = [p.at.x - spot.x, p.at.z - spot.z];
      hand.goal = p.at.clone();
    }
    if (hand.go) { aim(e); if (ray.ray.intersectPlane(plane, spot)) { const [x, z] = room(p, 0.62); hand.goal.set(clamp(spot.x + hand.off[0], -x, x), 0.62, clamp(spot.z + hand.off[1], 0.1, z)); } wake(); }
  };
  const up = (e) => {
    if (!hand || hand.id !== e.pointerId) return;
    const { p, go } = hand;
    hand = null;
    canvas.style.cursor = '';
    if (!p) { if (shown && e.type === 'pointerup') lower(shown); wake(); return; }
    if (go) { p.state = 'fall'; p.v.clampLength(0, 9); p.spin += p.v.x * -0.25; } else if (e.type === 'pointerup') { if (p.state === 'show') lower(p); else lift(p); }
    wake();
  };
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);

  const view = { x: 1.5, wide: false };
  const q0 = new Quaternion(); const q1 = new Quaternion(); const q2 = new Quaternion(); const eu = new Euler();
  const front = new Vector3(); const q3 = new Vector3(); const ahead = new Vector3();
  let clock = 0;
  let started = false;
  let still = 0;
  const spring = (p, k, v, goal, stiff, damp, h) => { p[v] += ((goal - p[k]) * stiff - p[v] * damp) * h; p[k] += p[v] * h; };

  /** How far out and how far forward a print can go and still be seen whole: there is no frame around the table to hide an edge. */
  function room(p, lift = Math.max(0, p.at.y)) {
    const c = Math.abs(Math.cos(p.yaw)); const s = Math.abs(Math.sin(p.yaw));
    const wide = (W / 2) * c + (H / 2) * s + 0.06; const deep = (H / 2) * c + (W / 2) * s + 0.06;
    const tan = Math.tan((camera.fov * Math.PI) / 360) * 0.97;
    camera.getWorldDirection(ahead);
    const eye = camera.position;
    // Straight down the bottom edge of the picture until it meets the height the print is at
    const down = ahead.y + ahead.z * tan; const out = ahead.z - ahead.y * tan;
    const z = Math.min(2.85, eye.z + ((lift - eye.y) / down) * out - deep);
    const near = (0 - eye.x) * ahead.x + (lift - eye.y) * ahead.y + (Math.min(p.at.z, z) + deep - eye.z) * ahead.z;
    return [Math.min(view.x, Math.max(0.05, near * tan * camera.aspect - wide)), z];
  }

  function stepPrint(p, h) {
    p.t += h;
    p.age += h;
    if (p.state === 'feed') {
      // The motor pulls in small steps, then lets go
      const T = 1.25;
      const u = clamp(p.t / T);
      const out = ease(u) * 0.86 + u * 0.14 + (u < 1 ? Math.sin(p.t * 74) * 0.004 : 0);
      p.at.z = SLOT.z - H / 2 + out * (H + 0.02);
      p.at.y = SLOT.y;
      const open = p.at.z + H / 2 - SLOT.z;
      p.droop = 0.36 * clamp(open / H) ** 1.5;
      p.hold = clamp(p.at.z - SLOT.z, -H / 2, H / 2);
      if (u >= 1) {
        p.state = 'fall'; p.t = 0;
        const [x, z, yaw] = p.to;
        const T2 = 0.62;
        p.v.set((x - p.at.x) / T2, 0.55, (z - p.at.z) / T2 * 0.9 + 0.2);
        p.spin = yaw / T2; p.tiltV = 2.4; p.rollV = yaw * 2.2; p.curlV = 0.9;
      }
      return;
    }
    p.droop += (0 - p.droop) * (1 - Math.exp(-h * 9));
    if (p.state === 'fall') {
      const floor = p.floor ?? (p.floor = 0.012 + pile.filter((o) => o !== p && (o.state === 'rest' || o.state === 'land')).length * 0.017);
      // Paper falls slower when it lies flat, and rides on air just before it lands
      const flat = Math.cos(p.tilt) * Math.cos(p.roll);
      const air = 1.1 + 3.2 * flat * flat + 7 * clamp(1 - (p.at.y - floor) / 0.3) * clamp(-p.v.y / 2);
      p.v.y += (-9.8 - p.v.y * air) * h;
      const drag = Math.exp(-h * 0.9);
      p.v.x *= drag; p.v.z *= drag;
      p.v.x += Math.sin(p.roll) * 5 * h;
      p.v.z += Math.sin(p.tilt) * 5 * h;
      p.at.addScaledVector(p.v, h);
      p.yaw += p.spin * h;
      spring(p, 'tilt', 'tiltV', 0, 34, 3.4, h);
      spring(p, 'roll', 'rollV', 0, 34, 3.4, h);
      if (p.at.y <= floor) {
        p.at.y = floor; p.state = 'land'; p.t = 0;
        p.curlV -= clamp(-p.v.y, 0, 4) * 0.55;
        p.v.y = 0;
        // Newest on top, and everything keeps its own height
        p.layer = Math.max(0, ...pile.filter((o) => o !== p).map((o) => o.layer)) + 1;
      }
    } else if (p.state === 'land' || p.state === 'rest') {
      const rub = Math.exp(-h * 6.5);
      p.v.x *= rub; p.v.z *= rub; p.spin *= rub;
      p.at.x += p.v.x * h; p.at.z += p.v.z * h;
      p.yaw += p.spin * h;
      spring(p, 'tilt', 'tiltV', 0, 260, 20, h);
      spring(p, 'roll', 'rollV', 0, 260, 20, h);
      p.at.y += (p.floor - p.at.y) * (1 - Math.exp(-h * 14));
      if (p.state === 'land' && p.t > 0.9) p.state = 'rest';
    } else if (p.state === 'held') {
      const g = hand?.goal;
      if (g) {
        p.v.x += ((g.x - p.at.x) * 210 - p.v.x * 24) * h; p.v.y += ((g.y - p.at.y) * 150 - p.v.y * 22) * h; p.v.z += ((g.z - p.at.z) * 210 - p.v.z * 24) * h;
        p.at.addScaledVector(p.v, h);
        spring(p, 'tilt', 'tiltV', clamp(-p.v.z * 0.09, -0.5, 0.5), 120, 13, h);
        spring(p, 'roll', 'rollV', clamp(-p.v.x * 0.09, -0.5, 0.5), 120, 13, h);
        p.spin *= Math.exp(-h * 5);
        p.yaw += p.spin * h;
      }
      p.floor = undefined;
    } else if (p.state === 'show') {
      spring(p, 'k', 'kv', 1, 62, 12.5, h);
      if (p.t > 0.75) spring(p, 'flip', 'flipV', Math.PI, 30, 7.6, h);
      p.floor = undefined;
    } else if (p.state === 'down') {
      spring(p, 'k', 'kv', 0, 50, 13, h);
      spring(p, 'flip', 'flipV', 0, 60, 13, h);
      if (p.k < 0.03 && Math.abs(p.flip) < 0.06) { p.state = 'fall'; p.at.y = Math.max(p.at.y, 0.2); p.v.set(0, -0.4, 0); p.k = 0; p.kv = 0; p.flip = 0; p.floor = undefined; }
    } else if (p.state === 'gone') {
      p.skin.m.uniforms.fade.value = clamp(1 - p.t / 0.35);
      p.mesh.castShadow = false;
    }
    spring(p, 'curl', 'curlV', p.state === 'show' ? 0.025 : p.state === 'held' ? 0.13 : p.state === 'fall' ? 0.1 : 0.02, 90, 8, h);
    // They stay on the table
    if (p.state !== 'show' && p.state !== 'down' && p.state !== 'held') { const [x, z] = room(p); if (Math.abs(p.at.x) > x) { p.at.x = Math.sign(p.at.x) * x; p.v.x *= -0.25; } if (p.at.z > z) { p.at.z = z; p.v.z *= -0.2; } if (p.at.z < 1.02 && p.state !== 'fall') p.v.z += (1.02 - p.at.z) * 30 * h; }
  }

  function setPrint(p) {
    const { mesh, skin } = p;
    eu.set(p.tilt, p.yaw, p.roll, 'YXZ');
    q0.setFromEuler(eu).multiply(FLAT);
    mesh.position.copy(p.at);
    if (p.k > 0.0005 || p.state === 'show') {
      camera.getWorldDirection(ahead);
      front.copy(camera.position).addScaledVector(ahead, view.near).addScaledVector(q3.set(0, 1, 0).applyQuaternion(camera.quaternion), 0.16);
      q1.copy(camera.quaternion).multiply(q2.setFromAxisAngle(UP, p.flip));
      const k = clamp(p.k, 0, 1.06);
      mesh.position.lerp(front, k);
      mesh.position.y += Math.sin(Math.min(1, k) * Math.PI) * 0.35;
      q0.slerp(q1, clamp(k));
    }
    mesh.quaternion.copy(q0);
    skin.bend.x = p.curl; skin.bend.y = p.curl * 0.35; skin.bend.z = p.droop; skin.bend.w = p.state === 'feed' ? p.hold : H / 2;
    skin.m.uniforms.near.value = clamp(p.k * 3);
    if (p.state !== 'gone') mesh.castShadow = p.k < 0.35;
    skin.m.uniforms.flash.value = flash * flash * 0.7;
    mesh.renderOrder = p.state === 'show' || p.state === 'down' ? 50 : p.layer;
  }

  return {
    scene, camera, cap: 2, exposure: 1.05, textures: [reverse, badge],
    size(w, h) {
      const a = w / h;
      camera.aspect = a;
      view.wide = a > 1.8;
      const far = a < 1.35 ? 8.3 * (1.35 / a) ** 0.45 : view.wide ? 7.9 : 8.3;
      camera.position.set(0, far * 0.47, 1 + far * 0.86);
      camera.lookAt(0, view.wide ? 0.36 : phone ? 0.16 : 0.3, 0.78);
      camera.updateProjectionMatrix();
      view.x = view.wide ? 2.7 : 1.45;
      view.near = Math.max(3.5, 3.55 / a);
    },
    tick(dt) {
      if (!started) {
        // The first one drops by itself once the table is properly in view
        const r = canvas.getBoundingClientRect();
        if (r.top + r.height * 0.55 < innerHeight && r.bottom > r.height * 0.4) { clock += dt; if (clock > 0.35) { started = true; snap(); } }
        if (!started && still > 2) return false;
        still += 1;
        return !started && still < 3;
      }
      const n = Math.max(1, Math.round(dt / 0.006));
      for (let i = 0; i < n && dt > 0; i += 1) pile.forEach((p) => stepPrint(p, dt / n));
      if (snapping) { snapping.t += dt; if (snapping.t > 0.22 && ready.length) { snapping = null; print(); } else if (snapping.t > 0.22) { fill(); if (snapping.t > 8) snapping = null; } }
      for (let i = pile.length - 1; i >= 0; i -= 1) if (pile[i].state === 'gone' && pile[i].t > 0.36) { scene.remove(pile[i].mesh); pile[i].skin.m.dispose(); pile[i].skin.depth.dispose(); pile[i].face.dispose(); pile[i].face.image.close?.(); pile.splice(i, 1); }
      // Heights follow the order they landed in
      order().sort((a, b) => a.layer - b.layer).forEach((p, i) => { p.floor = 0.012 + i * 0.017; });
      const feeding = snapping || pile.some((p) => p.state === 'feed');
      flash *= Math.exp(-dt * 7.5);
      if (flash < 0.004) flash = 0;
      slotGlow += ((feeding ? 1 : 0) - slotGlow) * (1 - Math.exp(-dt * (feeding ? 14 : 3)));
      if (slotGlow < 0.004) slotGlow = 0;
      lip.color.setRGB(1, 0.445, 0).multiplyScalar(0.55 + slotGlow * 0.9).lerp(new Color(1, 0.9, 0.62), slotGlow * 0.55);
      eye.color.setRGB(1, 0.445, 0).multiplyScalar(0.7 + slotGlow * 0.5);
      table.material.uniforms.flash.value = flash * flash;
      table.material.uniforms.slot.value = slotGlow;
      pop.intensity = flash * flash * 5;
      pile.forEach(setPrint);
      const busy = feeding || flash > 0 || slotGlow > 0 || pile.some((p) => ['fall', 'land', 'held', 'down', 'gone'].includes(p.state) || (p.state === 'show' && (p.t < 3 || Math.abs(p.flipV) > 0.01)) || (p.state === 'rest' && (Math.abs(p.v.x) + Math.abs(p.v.z) + Math.abs(p.curlV) > 0.002 || Math.abs(p.floor - p.at.y) > 0.0005)));
      still = busy ? 0 : still + 1;
      return still < 3;
    },
    off() { closed = true; button.remove(); look.remove(); },
    snap, pile,
  };
}
