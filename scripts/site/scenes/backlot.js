/**
 * The backlot at golden hour. Five open sets in a row, each one a real part of this site, and a camera on a dolly track
 * that rides past them as you scroll. Lights snap on when it gets to a set and dim when it leaves. Flare strolls along
 * with it and does that set's job when he reaches his mark.
 */
import { AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, LatheGeometry, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PointLight, RingGeometry, Scene, ShaderMaterial, SphereGeometry, SpotLight, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ball, box, brushed, FONT, grit, logo, paint, put, rod, type, weld } from './kit.js';
import { clamp, contact, dice, Mark, mix, smooth, tape } from './mark.js';

const GAP = 13;
/** The ground his feet cover in a second at his own pace, and the quickest his steps get before they turn into a blur. */
const STEP = 1.9;
const QUICK = 4.2;
/** The fastest the ground goes by between two sets, in units a second. It is never faster than his feet can keep up with. */
const STROLL = 5.7;
const HURRY = 11.5;
const TAU = Math.PI * 2;
const GOLD = '#ff9600';
const rgb = (a, k = 1) => `rgba(${a},${k})`;

/** The sky, the low sun haze, and thin clouds lit from underneath. dusk: 0 at the first set, 1 at the last. */
const SKY = `precision highp float; varying vec2 vS; uniform float dusk; uniform float drift;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y); }
  void main(){ float y = vS.y;
    vec3 day = mix(mix(vec3(1., .80, .47), vec3(.99, .62, .30), smoothstep(.02, .42, y)), vec3(.80, .49, .38), smoothstep(.36, 1., y));
    vec3 eve = mix(mix(vec3(1., .58, .27), vec3(.80, .33, .26), smoothstep(.02, .40, y)), vec3(.23, .13, .27), smoothstep(.30, .95, y));
    vec3 c = mix(day, eve, dusk); vec2 q = vec2(vS.x * 2.2 + drift, y * 9.); float f = noise(q) * .6 + noise(q * 2.3 + 4.) * .3 + noise(q * 5.1) * .1; float cloud = smoothstep(.50, .74, f) * smoothstep(.08, .3, y) * smoothstep(1.1, .5, y);
    c = mix(c, mix(vec3(1., .86, .62), vec3(1., .52, .34), dusk), cloud * .55); vec2 s = vec2((vS.x - .78) * 1.5, y - .10); c += vec3(1., .62, .22) * exp(-dot(s, s) * 5.) * .34;
    gl_FragColor = vec4(c, 1.); gl_FragColor.rgb += (hash(gl_FragCoord.xy) - .5) / 200.; }`;

export default async function backlot({ el, canvas, phone, env, picture, breath }) {
  const [, builder, invoice, receipt, card] = await Promise.all([type(), ...['builder', 'invoice', 'receipt', 'builder-card'].map((n) => picture(`/assets/story/${n}.webp`))]);
  const frame = el.querySelector('.fl-lot__set');
  const host = el.querySelector('.cx-cue');
  const stops = [...el.querySelectorAll('.fl-stop')];
  const next = dice(23);
  const scene = new Scene();
  const camera = new PerspectiveCamera(19, 1, 1, 90);
  const mark = new Mark({ el, canvas, camera, near: 4, far: 90 });
  scene.environment = env;
  scene.environmentIntensity = 0.3;
  scene.fog = new Fog('#f0a457', 25, 66);

  /* ——— Light: the sun low behind us, the sky, and one set of stage lights that belongs to whichever set you are at ——— */
  const sun = new DirectionalLight('#ffc27d', 2.7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  sun.shadow.radius = 2;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -11, right: 12, top: 9, bottom: -7, near: 2, far: 46 });
  const rim = new DirectionalLight('#ff9a3a', 1.3);
  rim.position.set(7, 5, -6);
  const air = new HemisphereLight('#ffd9b0', '#7a4a2c', 0.75);
  const lamp = new SpotLight('#ffe9c4', 0, 26, 0.62, 0.55, 1.1);
  const fill = new PointLight('#ffc36b', 0, 13, 1.5);
  scene.add(sun, sun.target, rim, rim.target, air, lamp, lamp.target, fill);

  /* ——— Surfaces everything shares ——— */
  const fine = grit(next, 0.6, [4, 4]);
  const std = (more) => new MeshStandardMaterial({ roughness: 0.85, ...more });
  const pine = paint(256, 256, (g) => { g.fillStyle = '#c99a62'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 90; i += 1) { g.strokeStyle = rgb('110,66,28', 0.08 + next() * 0.22); g.lineWidth = 0.6 + next() * 1.8; const y = next() * 256; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (next() - 0.5) * 18, 170, y + (next() - 0.5) * 18, 256, y + (next() - 0.5) * 8); g.stroke(); } }, { repeat: [1, 1] });
  const wood = std({ map: pine });
  const ply = std({ map: pine, color: '#d9b98c', side: DoubleSide });
  const black = std({ color: '#1b1815', roughness: 0.55, metalness: 0.5 });
  const steel = std({ color: '#b9b2a6', roughness: 0.42, metalness: 0.75, roughnessMap: brushed(next) });
  const bag = std({ color: '#25211c', bumpMap: fine, bumpScale: 1.4 });
  const strap = std({ color: GOLD });
  const cable = std({ color: '#171411', roughness: 0.7 });
  const cream = std({ color: '#ead6b0' });
  const gold = std({ color: GOLD, roughness: 0.5 });
  const coal = std({ color: '#26221d', roughness: 0.7 });
  const shade = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };

  /** Soft light around something that glows. */
  const halo = (color) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: { on: { value: 0 }, tint: { value: new Color(color) } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; uniform float on; uniform vec3 tint; void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.4); gl_FragColor = vec4(tint * a * on, 1.); }' });

  /** One set: things are added by surface and drawn together, and everything that lights up is on one switch. */
  class Set1 {
    /** @type {boolean} */ on;
    /** What it does each frame while you can see it. @type {(dt: number, lit: number) => void} */ live;
    /** What he does here: [seconds after he gets to his mark, what]. @type {[number, (f: any) => void][]} */ script;
    /** Seconds until he does it all again. @type {number} */ again;
    /** @type {(open: number) => void} */ iris;
    count = 0;
    slept = false;
    constructor(i) { this.g = new Group(); this.g.position.x = i * GAP; this.bins = new Map(); this.lights = []; this.lit = 0; this.v = 0; scene.add(this.g); }
    add(mat, ...geos) { if (!this.bins.has(mat)) this.bins.set(mat, []); this.bins.get(mat).push(...geos); return this; }
    mesh(geo, mat, x = 0, y = 0, z = 0) { const m = shade(new Mesh(geo, mat)); m.position.set(x, y, z); this.g.add(m); return m; }
    /** A surface that glows, as strong as the set's lights are up. */
    glow(color, power, more) { const m = std({ color: '#2a2016', emissive: color, emissiveIntensity: 0, ...more }); this.lights.push((k) => { m.emissiveIntensity = power * k; }); return m; }
    aura(color, power, list) { const m = halo(color); const mesh = new Mesh(weld(list.map(([x, y, z, r]) => put(new PlaneGeometry(r * 2, r * 2), x, y, z))), m); mesh.renderOrder = 3; this.g.add(mesh); this.lights.push((k) => { m.uniforms.on.value = power * k; mesh.visible = k > 0.01; }); return m; }
    screen(map, w, h, x, y, z, cropTop = 0, ratio = 0) {
      const m = new MeshBasicMaterial({ map, toneMapped: false, fog: false });
      const geo = new PlaneGeometry(w, h);
      // Shows the top part of a tall picture
      if (ratio) { const uv = geo.attributes.uv; const share = Math.min(1, (h / w) / ratio); for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - cropTop - (1 - uv.getY(i)) * share); }
      const mesh = new Mesh(geo, m);
      mesh.position.set(x, y, z);
      this.g.add(mesh);
      this.lights.push((k) => m.color.setScalar(0.1 + 0.9 * k));
      return mesh;
    }
    /** A painted flat with its lumber behind it and a brace at each end. */
    flat(map, w, h, x, z, ry = 0) {
      const front = std({ map, bumpMap: fine, bumpScale: 0.35 });
      const at = (geo) => put(put(geo, 0, 0, 0), x, 0, z, 0, ry, 0);
      const f = new PlaneGeometry(w, h);
      this.add(front, at(put(f, 0, h / 2, 0.06)));
      const back = [box(w, h, 0.05, 0, h / 2, 0.02)];
      for (const s of [-1, 1]) back.push(box(0.12, h, 0.2, s * (w / 2 - 0.06), h / 2, -0.1));
      for (const y of [0.06, h * 0.5, h - 0.06]) back.push(box(w, 0.12, 0.2, 0, y, -0.1));
      this.add(wood, ...back.map(at));
      for (const s of [-1, 1]) this.brace(at, s * (w / 2 - 0.2), h);
      return front;
    }
    brace(at, x, h) {
      const run = 2.1;
      const top = h * 0.72;
      this.add(wood, at(box(0.12, 0.12, run, x, 0.07, -run / 2 - 0.1)), at(box(0.12, Math.hypot(run, top), 0.12, x, top / 2, -run / 2 - 0.1, -Math.atan2(run, top))));
      this.add(bag, at(sack(x, 0.24, -run * 0.8, 0.1)));
    }
    /** Bare studs with sky showing through: the next flat, not skinned yet. */
    studs(w, h, x, z) { const g = [box(w, 0.13, 0.16, x, 0.07, z), box(w, 0.13, 0.16, x, h, z), box(w, 0.13, 0.16, x, h * 0.55, z)]; const n = Math.round(w / 1.15); for (let i = 0; i <= n; i += 1) g.push(box(0.13, h, 0.16, x - w / 2 + (i * w) / n, h / 2, z)); g.push(box(0.1, Math.hypot(w, h) * 0.98, 0.05, x, h / 2, z + 0.1, 0, 0, Math.atan2(w, h))); this.add(wood, ...g); }
    /** A pipe of lamps over the set, and the light that comes out of them. */
    rig(from, to, y, z, count) {
      const lens = this.glow('#ffd08a', 5);
      this.add(black, rod(0.055, to - from + 1.2, (from + to) / 2, y, z, 0, 0, Math.PI / 2));
      const around = [];
      for (let i = 0; i < count; i += 1) {
        const x = mix(from, to, count > 1 ? i / (count - 1) : 0.5);
        const can = (geo) => put(put(geo, 0, 0, 0, -0.85, 0, 0), x, y - 0.5, z);
        this.add(black, rod(0.03, 0.36, x, y - 0.2, z), can(new CylinderGeometry(0.2, 0.27, 0.62, 18, 1, true)), can(put(new CylinderGeometry(0.2, 0.2, 0.05, 18), 0, 0.31, 0)));
        for (const [dx, dz, rx, rz] of [[0.33, 0, 0, 0.5], [-0.33, 0, 0, -0.5], [0, 0.33, -0.5, 0], [0, -0.33, 0.5, 0]]) this.add(black, can(box(dx ? 0.02 : 0.4, 0.3, dz ? 0.02 : 0.4, dx, -0.42, dz, rx, 0, rz)));
        this.add(lens, can(put(new CylinderGeometry(0.245, 0.245, 0.02, 18), 0, -0.27, 0)));
        around.push([x, y - 0.74, z + 0.28, 0.95]);
      }
      this.aura('#ffa234', 0.6, around);
    }
    /** A movie lamp on a stand, with its cable run back to the power. */
    stand(x, z, h, face) {
      const lens = this.glow('#ffd598', 6);
      const put1 = (geo) => put(put(geo, 0, 0, 0, 0.16, face, 0), x, h, z);
      for (let i = 0; i < 3; i += 1) { const a = face + 0.5 + (i * TAU) / 3; this.add(black, rod(0.035, 1.25, x + Math.sin(a) * 0.36, 0.44, z + Math.cos(a) * 0.36, Math.cos(a) * -0.72, 0, Math.sin(a) * 0.72)); }
      this.add(black, rod(0.045, h - 0.3, x, h / 2 + 0.1, z), put1(put(new CylinderGeometry(0.36, 0.42, 0.62, 24, 1, true), 0, 0, 0, Math.PI / 2)), put1(put(new CylinderGeometry(0.36, 0.3, 0.12, 24), 0, 0, -0.36, Math.PI / 2)));
      for (const s of [-1, 1]) this.add(black, put1(box(0.03, 0.66, 0.5, s * 0.52, 0, 0.5, 0, s * 0.45, 0)), put1(box(0.66, 0.03, 0.5, 0, s * 0.52, 0.5, s * -0.45, 0, 0)));
      this.add(steel, put1(rod(0.05, 1.0, 0, 0, 0, 0, 0, Math.PI / 2)));
      this.add(lens, put1(put(new CylinderGeometry(0.37, 0.37, 0.03, 28), 0, 0, 0.26, Math.PI / 2)));
      this.aura('#ffae45', 0.7, [[x + Math.sin(face) * 0.5, h, z + 0.55, 1.5]]);
      this.add(bag, sack(x + 0.1, 0.2, z + 0.28, 0.4));
      this.add(strap, box(0.12, 0.05, 0.3, x + 0.1, 0.36, z + 0.28));
      this.cord([[x, 0.05, z - 0.2], [x - 0.8, 0.05, z + 0.7], [x - 2.1, 0.05, z + 0.2], [x - 2.4, 0.05, z - 1.4], [x + 0.4, 0.05, z - 3.2]]);
    }
    cord(pts) { this.add(cable, new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 40, 0.042, 6)); }
    build() { for (const [mat, geos] of this.bins) { const m = shade(new Mesh(weld(geos), mat)); this.g.add(m); } this.bins.clear(); }
  }
  /** A sandbag, slumped over whatever it is holding down. */
  function sack(x, y, z, turn = 0) { const g = new RoundedBoxGeometry(0.92, 0.3, 0.46, 3, 0.13); const p = g.attributes.position; for (let i = 0; i < p.count; i += 1) { const a = p.getX(i); p.setY(i, p.getY(i) * (1 - 0.35 * Math.exp(-a * a * 60)) - a * a * 0.42); } g.computeVertexNormals(); return put(g, x, y, z, 0, turn, 0); }

  /** Paint on plywood: brush marks, a dirty foot, and light wear. */
  const age = (g, w, h, dirt = 0.3) => {
    for (let i = 0; i < 160; i += 1) { g.fillStyle = next() > 0.5 ? rgb('255,240,210', next() * 0.05) : rgb('40,18,0', next() * 0.06); g.fillRect(next() * w - 40, next() * h, 40 + next() * w * 0.3, 1 + next() * 7); }
    const f = g.createLinearGradient(0, h * 0.72, 0, h);
    f.addColorStop(0, rgb('40,20,6', 0));
    f.addColorStop(1, rgb('40,20,6', dirt));
    g.fillStyle = f;
    g.fillRect(0, h * 0.72, w, h * 0.28);
  };
  const words = (g, text, x, y, size, color, align = 'left', max) => { g.font = `800 ${size}px ${FONT}`; g.letterSpacing = `${-size * 0.045}px`; g.textAlign = align; g.fillStyle = color; g.fillText(text, x, y, max); };

  await breath();
  /* ——— The lot behind the sets ——— */
  const sky = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ depthWrite: false, depthTest: false, fog: false, toneMapped: false, uniforms: { dusk: { value: 0 }, drift: { value: 0 } }, vertexShader: 'varying vec2 vS; void main(){ vS = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: SKY }));
  sky.renderOrder = -10;
  scene.add(sky);
  const lot = new Set1(0);
  const stageFace = (n) => paint(512, 512, (g, w, h) => { g.fillStyle = '#e9c790'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 16) { g.fillStyle = rgb('90,45,14', 0.1); g.fillRect(x, 0, 3, h); } words(g, 'Stage', 50, 150, 92, '#2a1c10'); words(g, n, 50, 330, 200, '#2a1c10'); g.fillStyle = '#3a2718'; g.fillRect(300, 250, 170, 262); g.fillStyle = rgb('255,200,120', 0.12); for (let y = 262; y < 512; y += 26) g.fillRect(300, y, 170, 3); age(g, w, h); });
  const roof = std({ color: '#a8622f', roughness: 0.7 });
  /** @type {[number, string, number, number, number][]} */ ([[-9, '1', -19, 13, 8.4], [7, '2', -24, 15, 10], [25, '3', -18, 13, 8], [41, '4', -25, 16, 11], [58, '5', -19, 13, 8.6], [74, '6', -25, 15, 10]]).forEach(([x, n, z, w, h]) => {
    lot.add(std({ map: stageFace(n) }), put(new PlaneGeometry(w, h), x, h / 2, z + 0.02));
    // A long barrel roof on each one
    lot.add(roof, put(new CylinderGeometry(w / 2, w / 2, 8, 36, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 0.42), x, h, z - 4, Math.PI / 2, 0, 0), box(w, h, 0.1, x, h / 2, z - 0.1));
    lot.add(coal, box(w + 0.3, 0.3, 0.4, x, h, z + 0.1));
  });
  // The water tower every studio has, with ours on it
  { const x = 33;
    const z = -31;
    const tank = paint(1024, 256, (g, w, h) => { g.fillStyle = '#f0d3a0'; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i += 1) { g.fillStyle = rgb('90,45,14', 0.07); g.fillRect((i * w) / 40, 0, 4, h); } for (const c of [0.0, 0.5]) { logo(g, w * (c + 0.17), 44, 134, '#c8590a'); } });
    lot.add(std({ map: tank }), put(new CylinderGeometry(3.7, 3.7, 3.7, 40, 1, true, Math.PI), x, 13.5, z));
    lot.add(roof, put(new CylinderGeometry(0.2, 4.0, 1.5, 40), x, 16.05, z), put(new CylinderGeometry(3.7, 2.7, 0.8, 40), x, 11.3, z));
    for (const [a, b] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) lot.add(coal, rod(0.2, 11.4, x + a * 0.8, 5.6, z + b, b * 0.02, 0, -a * 0.02));
    for (const y of [4.5, 8.6]) lot.add(coal, box(6.4, 0.2, 0.2, x, y, z + 2), box(8, 0.12, 0.12, x, y - 2.4, z + 2, 0, 0, 0.62), box(8, 0.12, 0.12, x, y - 2.4, z + 2, 0, 0, -0.62)); }
  // Pines, because this is Atlanta
  { const tree = std({ color: '#4d4a2a', roughness: 1 });
    for (let i = 0; i < (phone ? 16 : 26); i += 1) { const x = -20 + i * (phone ? 7 : 4.3) + next() * 3; const z = -34 - next() * 8; const h = 7 + next() * 7; for (let k = 0; k < 3; k += 1) lot.add(tree, put(new CylinderGeometry(0.05, (1.9 - k * 0.42), h * 0.42, 7), x, h * (0.34 + k * 0.24), z)); } }
  // Poles and the wire of bulbs strung between them, all the way down the lot
  const bulbs = [];
  { const wire = [];
    for (let i = -1; i < 6; i += 1) { const x = i * GAP - 5.4; lot.add(wood, rod(0.09, 9.4, x, 4.7, -5.2)); if (i < 5) { const c = new CatmullRomCurve3([new Vector3(x, 9.3, -5.2), new Vector3(x + GAP * 0.28, 8.35, -5.2), new Vector3(x + GAP * 0.72, 8.35, -5.2), new Vector3(x + GAP, 9.3, -5.2)]); wire.push(new TubeGeometry(c, 24, 0.022, 4)); for (let k = 1; k < 12; k += 1) { const p = c.getPoint(k / 12); bulbs.push([p.x, p.y - 0.13, p.z]); } } }
    lot.add(cable, ...wire); }
  const warm = std({ color: '#fff0cf', emissive: '#ffb648', emissiveIntensity: 1.2 });
  lot.add(warm, ...bulbs.map((p) => put(new SphereGeometry(0.1, 8, 6), ...p)));
  const wash = lot.aura('#ff9a2e', 0.5, bulbs.map(([x, y, z]) => [x, y, z + 0.1, 0.62]));
  await breath();
  // The ground: old concrete, with the long joints and tire marks a lot has
  const ground = paint(1024, 1024, (g, w, h) => {
    g.fillStyle = '#c08a59';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) { g.fillStyle = next() > 0.5 ? rgb('255,214,160', next() * 0.12) : rgb('70,32,10', next() * 0.14); const s = 1 + next() * 5; g.fillRect(next() * w, next() * h, s * (1 + next() * 5), s); }
    g.fillStyle = rgb('60,28,10', 0.5);
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, 0, 5, h);
    g.strokeStyle = rgb('50,24,10', 0.12);
    g.lineWidth = 22;
    for (let i = 0; i < 4; i += 1) { g.beginPath(); g.moveTo(-20, 300 + i * 150); g.bezierCurveTo(300, 240 + i * 170, 700, 400 + i * 120, 1050, 300 + i * 160); g.stroke(); }
  }, { repeat: [16, 7] });
  const land = new Mesh(new PlaneGeometry(140, 60), std({ map: ground, roughness: 0.95, bumpMap: fine, bumpScale: 0.6 }));
  land.rotation.x = -Math.PI / 2;
  land.position.set(26, 0, -22);
  land.receiveShadow = true;
  scene.add(land);
  // The dolly track, running the whole way along the front
  { const long = GAP * 5 + 16;
    const x = GAP * 2;
    lot.add(steel, rod(0.07, long, x, 0.2, 3.85, 0, 0, Math.PI / 2), rod(0.07, long, x, 0.2, 5.0, 0, 0, Math.PI / 2));
    for (let i = 0; i < long / 1.3; i += 1) lot.add(wood, box(0.22, 0.09, 1.7, x - long / 2 + i * 1.3, 0.06, 4.42)); }
  lot.build();

  const sets = [];

  await breath();
  /* ——— 1. The stage door ——— */
  { const s = new Set1(0);
    const W = 9.8;
    const HH = 6.3;
    const wall = paint(1400, 900, (g, w, h) => {
      g.fillStyle = '#4b2114';
      g.fillRect(0, 0, w, h);
      const bh = 26;
      for (let y = 0; y < h; y += bh) for (let x = -80; x < w; x += 74) { const o = (y / bh) % 2 ? 37 : 0; const v = next(); g.fillStyle = v > 0.86 ? '#a4512c' : v > 0.5 ? '#8c3f22' : '#7c361d'; g.fillRect(x + o + 2, y + 2, 70, bh - 4); }
      g.fillStyle = '#17120d';
      g.fillRect(0, 0, w, 58);
      g.fillStyle = GOLD;
      g.fillRect(0, 58, w, 8);
      age(g, w, h, 0.45);
    });
    s.flat(wall, W, HH, 1.7, -2.5);
    s.studs(3.6, 7.3, 6.9, -3.5);
    s.rig(-1.8, 5.2, 7.35, 0.6, phone ? 3 : 4);
    s.stand(7.0, -0.2, 4.6, -0.7);
    // The door is a lens: a gold ring, nine blades, and the light behind them
    const c = new Vector3(0.05, 3.02, -2.38);
    const R = 2.75;
    const turned = (pts, seg = 90) => put(new LatheGeometry(pts.reverse().map(([r, y]) => new Vector2(r, y)), seg), c.x, c.y, c.z, Math.PI / 2);
    s.add(black, turned([[R + 0.02, 0.1], [R + 0.08, 0.34], [R + 0.36, 0.34], [R + 0.44, 0.2], [R + 0.44, 0]]));
    s.add(gold, turned([[R + 0.13, 0.345], [R + 0.2, 0.36], [R + 0.27, 0.345]]));
    for (let i = 0; i < 18; i += 1) { const a = (i / 18) * TAU; s.add(steel, rod(0.05, 0.06, c.x + Math.cos(a) * (R + 0.38), c.y + Math.sin(a) * (R + 0.38), c.z + 0.31, Math.PI / 2)); }
    const inside = new Mesh(new PlaneGeometry(R * 2, R * 2), new ShaderMaterial({ toneMapped: false, transparent: true, depthWrite: false, uniforms: { on: { value: 0 }, flash: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; uniform float on; uniform float flash; void main(){ float r = length(vQ); if (r > 1.) discard; vec3 c = mix(vec3(1., .94, .74), vec3(1., .60, .13), smoothstep(.45, 1., r)); float a = atan(vQ.y, vQ.x); c *= .9 + .1 * sin(a * 18.); gl_FragColor = vec4(mix(vec3(.05, .025, .012), c, on) + flash * vec3(1., .96, .88), 1.); }' }));
    inside.position.copy(c).add(new Vector3(0, 0, 0.02));
    s.g.add(inside);
    const N = 9;
    const ARC = 6;
    const per = ARC + 3;
    const geo = new BufferGeometry();
    const xyz = new Float32Array(N * per * 3);
    const nor = new Float32Array(N * per * 3);
    const idx = [];
    for (let i = 0; i < N; i += 1) { for (let k = 1; k < per - 1; k += 1) idx.push(i * per, i * per + k, i * per + k + 1); const a = ((i + 1.2) / N) * TAU; const n = new Vector3(Math.cos(a) * 0.35, Math.sin(a) * 0.35, 1).normalize(); for (let k = 0; k < per; k += 1) nor.set([n.x, n.y, n.z], (i * per + k) * 3); }
    geo.setAttribute('position', new BufferAttribute(xyz, 3));
    geo.setAttribute('normal', new BufferAttribute(nor, 3));
    geo.setIndex(idx);
    const leaves = new Mesh(geo, std({ color: '#3a332b', metalness: 0.75, roughness: 0.45, side: DoubleSide }));
    leaves.position.copy(c).add(new Vector3(0, 0, 0.06));
    leaves.frustumCulled = false;
    leaves.receiveShadow = true;
    s.g.add(leaves);
    let was = -1;
    s.iris = (t) => {
      if (Math.abs(t - was) < 0.002) return;
      was = t;
      const r = R * (0.012 + 0.95 * t);
      const spin = (1 - t) * 1.7;
      const P = Array.from({ length: N + 1 }, (_, i) => { const a = spin + (i / N) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
      const far = ([x, y], [nx, ny]) => { const l = Math.hypot(nx - x, ny - y) || 1; const ux = (nx - x) / l; const uy = (ny - y) / l; const b = nx * ux + ny * uy; const k = -b + Math.sqrt(Math.max(0, b * b - (nx * nx + ny * ny) + R * R)); return [nx + ux * k, ny + uy * k]; };
      const Q = P.slice(0, N).map((p, i) => far(/** @type {[number, number]} */ (p), /** @type {[number, number]} */ (P[i + 1])));
      for (let i = 0; i < N; i += 1) { const a = Q[i]; const b = Q[(i + N - 1) % N]; const a0 = Math.atan2(a[1], a[0]); let a1 = Math.atan2(b[1], b[0]); while (a1 > a0) a1 -= TAU; const pts = [P[i], P[i + 1]]; for (let k = 0; k <= ARC; k += 1) { const v = a0 + ((a1 - a0) * k) / ARC; pts.push([Math.cos(v) * R, Math.sin(v) * R]); } pts.forEach(([x, y], k) => xyz.set([x, y, (k === 0 ? 0.06 : 0.01) + i * 0.004], (i * per + k) * 3)); }
      geo.attributes.position.needsUpdate = true;
    };
    s.iris(0.02);
    // The sign over the wall beside it, and the red light that means quiet
    const sign = paint(512, 300, (g, w, h) => { g.fillStyle = '#fff3d6'; g.fillRect(0, 0, w, h); words(g, 'Stage', w / 2, 128, 128, '#1c1408', 'center'); words(g, 'door', w / 2, 244, 128, '#1c1408', 'center'); });
    s.add(black, box(2.36, 1.44, 0.3, 4.85, 4.5, -2.25));
    const lit = s.glow('#ffffff', 0.95, { map: sign, emissiveMap: sign, color: '#ffffff' });
    s.add(lit, put(new PlaneGeometry(2.16, 1.26), 4.85, 4.5, -2.09));
    s.add(black, box(0.62, 0.36, 0.34, 4.85, 2.82, -2.25));
    s.add(s.glow('#ff2a12', 4.5, { color: '#4a0d06' }), put(new SphereGeometry(0.21, 20, 12), 4.85, 3.08, -2.2));
    s.aura('#ff3a1a', 0.55, [[4.85, 3.1, -1.95, 0.8]]);
    // Steps up to it, and cases waiting to go in
    s.add(coal, box(1.5, 1.06, 1.1, 4.75, 0.53, -1.6), box(1.1, 0.72, 0.9, 5.0, 1.43, -1.65));
    for (const [x, y, z, w, h, d] of [[4.75, 0.53, -1.6, 1.5, 1.06, 1.1], [5.0, 1.43, -1.65, 1.1, 0.72, 0.9]]) for (const sx of [-1, 1]) for (const sy of [-1, 1]) s.add(steel, box(0.07, 0.07, d, x + (sx * w) / 2, y + (sy * h) / 2, z), box(w, 0.07, 0.07, x, y + (sy * h) / 2, z + d / 2), box(0.07, h, 0.07, x + (sx * w) / 2, y, z + d / 2), ball(0.075, x + (sx * w) / 2, y + (sy * h) / 2, z + d / 2));
    let open = 0;
    let openV = 0;
    s.live = (dt, k) => { const goal = s.on ? 0.97 : 0.02; openV += ((goal - open) * 60 - openV * 11) * dt; open += openV * dt; s.iris(clamp(open, 0.01, 1)); inside.material.uniforms.on.value = k; inside.material.uniforms.flash.value = flash; };
    s.script = [[0.25, (f) => { f.pose('stand'); f.hop(1.15); }], [1.3, (f) => f.snap()], [3.4, (f) => f.pose('thumbs', 2200)]];
    s.again = 9;
    s.build();
    sets.push(s); }

  await breath();
  /* ——— 2. The front desk ——— */
  const aims = [];
  { const s = new Set1(1);
    const wall = paint(1400, 900, (g, w, h) => {
      g.fillStyle = '#f1dfb9';
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x += 86) { g.fillStyle = rgb('214,160,84', 0.24); g.fillRect(x, 0, 43, h * 0.64); }
      g.fillStyle = '#2b2721';
      g.fillRect(0, h * 0.64, w, h * 0.36);
      for (let x = 0; x < w; x += 58) { g.fillStyle = rgb('0,0,0', 0.45); g.fillRect(x, h * 0.66, 4, h * 0.32); g.fillStyle = rgb('255,220,160', 0.07); g.fillRect(x + 4, h * 0.66, 3, h * 0.32); }
      g.fillStyle = GOLD;
      g.fillRect(0, h * 0.63, w, 12);
      age(g, w, h);
    });
    s.flat(wall, 9.8, 6.1, 1.7, -2.5);
    s.studs(3.2, 6.9, 7.0, -3.5);
    s.rig(-1.8, 5.2, 7.35, 0.6, phone ? 3 : 4);
    s.stand(7.1, 0.0, 4.4, -0.75);
    // The board of places he can take you, the same ones he has in the corner of every page
    s.add(wood, box(3.0, 3.36, 0.1, 4.36, 4.06, -2.36));
    s.add(coal, box(2.84, 3.2, 0.12, 4.36, 4.06, -2.32));
    const labels = ['See our work', 'Prices', 'Ask a question'];
    labels.forEach((text, i) => {
      const art = (bg, ink) => paint(640, 210, (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); words(g, text, 40, 129, 66, ink); g.strokeStyle = ink; g.lineWidth = 13; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(548, 105); g.lineTo(604, 105); g.moveTo(580, 80); g.lineTo(605, 105); g.lineTo(580, 130); g.stroke(); });
      const map = art(GOLD, '#120d04');
      const m = std({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0, roughness: 0.5 });
      const y = 5.06 - i;
      const plate = s.mesh(new RoundedBoxGeometry(2.56, 0.82, 0.16, 3, 0.06), gold, 4.36, y, -2.2);
      const face = new Mesh(new PlaneGeometry(2.5, 0.78), m);
      face.position.z = 0.083;
      plate.add(face);
      const dot = document.createElement('i');
      dot.className = 'fl-aim';
      dot.setAttribute('aria-hidden', 'true');
      aims.push({ dot, plate, m, at: new Vector3(GAP + 3.5, y, -2.1), k: 0 });
    });
    // The desk, a bell to ring, and the page open on the screen
    s.add(wood, box(3.9, 0.14, 1.24, 4.75, 1.72, -1.35));
    s.add(gold, box(3.7, 1.62, 0.1, 4.75, 0.84, -0.84));
    s.add(coal, ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(0.05, 1.5, 0.02, 3.2 + i * 0.52, 0.86, -0.78)), box(3.74, 0.16, 0.14, 4.75, 0.1, -0.84));
    s.add(steel, put(new SphereGeometry(0.17, 24, 10, 0, TAU, 0, Math.PI / 2), 3.4, 1.84, -1.05), rod(0.025, 0.08, 3.4, 2.03, -1.05));
    s.add(coal, rod(0.19, 0.05, 3.4, 1.82, -1.05));
    s.add(black, box(1.0, 1.2, 0.08, 6.28, 2.44, -1.3, -0.12), box(0.6, 0.05, 0.4, 6.28, 1.82, -1.3));
    s.screen(card, 0.9, 1.1, 6.28, 2.445, -1.25, 0, 930 / 584).rotation.x = -0.12;
    let which = -1;
    s.live = (dt, k) => { const f = host.cueStage; const n = s.on && f && f.name === 'aim' ? Math.floor((f.aimT || 0) / 2.4) % 3 : -1; if (n !== which) which = n; aims.forEach((a, i) => { a.k += ((i === which ? 1 : 0) - a.k) * (1 - Math.exp(-dt * 10)); a.m.emissiveIntensity = k * (0.12 + 0.55 * a.k); a.plate.position.z = -2.2 + 0.22 * a.k; a.plate.scale.setScalar(1 + 0.05 * a.k); }); };
    s.script = [[0.3, (f) => f.aim(aims.map((a) => a.dot))]];
    s.build();
    sets.push(s); }

  await breath();
  /* ——— 3. The price counter ——— */
  { const s = new Set1(2);
    const wall = paint(1400, 900, (g, w, h) => {
      g.fillStyle = '#1f1b16';
      g.fillRect(0, 0, w, h);
      const th = 45;
      for (let y = 0; y < h; y += th) for (let x = -70; x < w; x += 100) { const o = (y / th) % 2 ? 50 : 0; const v = next(); g.fillStyle = v > 0.6 ? '#38312a' : '#312b24'; g.fillRect(x + o + 2, y + 2, 96, th - 4); g.fillStyle = rgb('255,214,150', 0.06); g.fillRect(x + o + 4, y + 4, 92, 3); }
      age(g, w, h, 0.4);
    });
    s.flat(wall, 9.8, 5.7, 1.7, -2.5);
    s.studs(3.4, 6.7, 6.9, -3.5);
    s.rig(-1.8, 5.2, 7.35, 0.6, phone ? 3 : 4);
    s.stand(7.2, 0.1, 4.2, -0.75);
    // A striped awning, sewn in strips
    const strips = 14;
    for (let i = 0; i < strips; i += 1) { const w = 9.4 / strips; const x = -2.9 + (i + 0.5) * w; const mat = i % 2 ? cream : gold; s.add(mat, box(w, 0.05, 1.75, x, 5.72, -1.72, 0.52), put(new CylinderGeometry(w / 2, w / 2, 0.05, 20, 1, false, Math.PI / 2, Math.PI), x, 5.17, -0.95, Math.PI / 2, 0, 0)); }
    // The counter, and the builder on a big phone: the same picture you see on the pricing page
    s.add(cream, box(4.2, 1.35, 1.1, 5.0, 0.7, -1.5));
    s.add(wood, box(4.4, 0.13, 1.34, 5.0, 1.44, -1.5));
    for (let i = 0; i < 7; i += 1) s.add(gold, box(0.34, 1.1, 0.04, 3.2 + i * 0.6, 0.7, -0.94));
    s.mesh(new RoundedBoxGeometry(2.02, 3.52, 0.16, 5, 0.075), black, 4.62, 3.3, -1.75);
    const shot = s.screen(builder, 1.88, 3.38, 4.62, 3.3, -1.66, 0, 1180 / 640);
    // Before the package has anything in it
    const blank = paint(512, 920, (g, w, h) => { g.fillStyle = '#f7f4ed'; g.fillRect(0, 0, w, h); words(g, 'Build your', 44, 150, 78, '#000'); words(g, 'package', 44, 232, 78, '#000'); for (let i = 0; i < 3; i += 1) { g.fillStyle = '#fff'; g.beginPath(); g.roundRect(40, 296 + i * 190, 432, 162, 34); g.fill(); g.fillStyle = 'rgba(28,22,8,.12)'; g.beginPath(); g.roundRect(72, 334 + i * 190, 210, 26, 13); g.roundRect(72, 376 + i * 190, 130, 22, 11); g.fill(); g.fillStyle = GOLD; g.beginPath(); g.arc(410, 377 + i * 190, 34, 0, TAU); g.fill(); g.fillStyle = '#000'; g.fillRect(396, 373 + i * 190, 28, 7); g.fillRect(406.5, 363 + i * 190, 7, 28); } });
    const empty = s.screen(blank, 1.88, 3.38, 4.62, 3.3, -1.655);
    empty.material.transparent = true;
    // The register beside it
    s.add(coal, box(1.0, 0.62, 0.8, 6.35, 1.84, -1.45), box(0.92, 0.3, 0.12, 6.35, 2.3, -1.6));
    const digits = paint(256, 96, (g, w, h) => { g.fillStyle = '#140d02'; g.fillRect(0, 0, w, h); words(g, '$1,150', w / 2, 72, 66, '#ffb200', 'center'); });
    const till = std({ color: '#000', emissive: '#ffffff', emissiveMap: digits, emissiveIntensity: 0 });
    s.add(till, put(new PlaneGeometry(0.84, 0.26), 6.35, 2.3, -1.535));
    for (let i = 0; i < 9; i += 1) s.add(cream, box(0.14, 0.05, 0.12, 6.12 + (i % 3) * 0.22, 2.17, -1.35 + Math.floor(i / 3) * 0.17));
    let added = 0;
    s.live = (dt, k) => { added += ((s.count ? 1 : 0) - added) * (1 - Math.exp(-dt * 9)); empty.material.opacity = 1 - added; empty.visible = added < 0.99; shot.visible = added > 0.01; till.emissiveIntensity = 1.5 * k * added; };
    s.script = [[0.15, (f) => { s.count = 0; f.setSlate('Your\\ntotal|0|1'); f.pose('slate'); }], [1.9, (f) => { s.count = 1; f.setSlate('Total\\n$1,150|1|1'); f.clap(); }]];
    s.again = 8;
    s.build();
    sets.push(s); }

  await breath();
  /* ——— 4. The mail room ——— */
  { const s = new Set1(3);
    const wall = paint(1400, 900, (g, w, h) => { g.fillStyle = '#2f4d49'; g.fillRect(0, 0, w, h); for (let x = 0; x < w; x += 140) { g.fillStyle = rgb('255,240,200', 0.05); g.fillRect(x, 0, 70, h); } g.fillStyle = '#223a37'; g.fillRect(0, h * 0.7, w, h * 0.3); g.fillStyle = GOLD; g.fillRect(0, h * 0.69, w, 10); age(g, w, h, 0.4); });
    s.flat(wall, 9.8, 6.2, 1.7, -2.5);
    s.studs(3.4, 7.0, 6.9, -3.5);
    s.rig(-1.8, 5.2, 7.35, 0.6, phone ? 3 : 4);
    s.stand(7.2, 0.1, 4.4, -0.75);
    // Pigeonholes with letters in them
    const bx = 4.55;
    const by = 4.55;
    const cw = 0.72;
    const ch = 0.56;
    s.add(coal, box(cw * 4, ch * 4, 0.04, bx, by, -2.42));
    for (let i = 0; i <= 4; i += 1) s.add(wood, box(0.07, ch * 4 + 0.07, 0.6, bx - cw * 2 + i * cw, by, -2.14), box(cw * 4 + 0.07, 0.07, 0.6, bx, by - ch * 2 + i * ch, -2.14));
    const paper = std({ color: '#fdf3dd' });
    for (let i = 0; i < 16; i += 1) { if (next() < 0.24) continue; const n = 1 + Math.floor(next() * 3); for (let k = 0; k < n; k += 1) s.add(next() > 0.72 ? gold : paper, box(cw * 0.7, 0.035, 0.42, bx - cw * 1.5 + (i % 4) * cw + (next() - 0.5) * 0.06, by - ch * 1.5 + Math.floor(i / 4) * ch - ch / 2 + 0.07 + k * 0.05, -2.02 + next() * 0.06, 0, (next() - 0.5) * 0.16)); }
    // The desk with your message on the screen. When it lands, the screen says so.
    s.add(wood, box(4.0, 0.14, 1.25, 5.0, 1.55, -1.4), ...[-1.85, 1.85].map((d) => box(0.14, 1.5, 1.1, 5.0 + d, 0.76, -1.4)));
    s.add(coal, box(0.9, 0.42, 1.0, 6.2, 1.24, -1.36));
    s.add(black, box(1.98, 1.62, 0.1, 4.35, 2.72, -1.6), box(0.16, 0.4, 0.12, 4.35, 1.82, -1.62), box(0.86, 0.05, 0.46, 4.35, 1.65, -1.55));
    const one = s.screen(invoice, 1.86, 1.5, 4.35, 2.72, -1.545, 0, 1101 / 640);
    const two = s.screen(receipt, 1.86, 1.5, 4.35, 2.72, -1.54, 0, 1101 / 640);
    two.visible = false;
    s.add(cream, box(1.1, 0.05, 0.36, 4.3, 1.65, -1.1));
    for (let r = 0; r < 3; r += 1) for (let i = 0; i < 9; i += 1) s.add(coal, box(0.085, 0.03, 0.07, 3.87 + i * 0.108, 1.685, -1.2 + r * 0.1));
    // The slot it all goes into, and the letters that fly to it
    s.add(steel, box(1.15, 0.52, 0.08, 5.95, 2.62, -2.4));
    s.add(coal, box(0.86, 0.12, 0.05, 5.95, 2.64, -2.35));
    const letters = [0, 1, 2, 3].map(() => { const l = new Group(); const a = shade(new Mesh(new BoxGeometry(0.72, 0.48, 0.02), paper)); const flap = shade(new Mesh(new CylinderGeometry(0.02, 0.36, 0.02, 3), gold)); flap.rotation.set(Math.PI / 2, 0, 0); flap.scale.set(1.1, 1, 0.6); flap.position.set(0, 0.07, 0.014); l.add(a, flap); l.visible = false; s.g.add(l); return l; });
    let fly = 9;
    s.live = (dt) => {
      fly += dt;
      letters.forEach((l, i) => { const t = clamp((fly - i * 0.16) / 0.85); l.visible = t > 0 && t < 1; if (!l.visible) return; const e = t * t * (3 - 2 * t); l.position.set(mix(4.35, 5.95, e) + Math.sin(t * 7 + i) * 0.16 * (1 - t), mix(2.8, 2.66, e) + Math.sin(t * Math.PI) * (1.5 - i * 0.18), mix(-1.3, -2.3, e) + Math.sin(t * Math.PI) * 1.1); l.rotation.set(t * 5 + i, t * 3.4, (1 - t) * 1.2); l.scale.setScalar(Math.min(1, t * 5) * (1 - smooth(0.88, 1, t) * 0.7)); });
      if (!s.on) { two.visible = false; one.visible = true; }
    };
    s.script = [[0.2, (f) => { two.visible = false; one.visible = true; f.pose('listen'); }], [2.6, (f) => f.pose('oops')], [4.2, (f) => f.pose('work')], [6.1, (f) => { two.visible = true; one.visible = false; fly = 0; f.pose('cheer', 2600); f.home = 'stand'; f.hop(1); }]];
    s.again = 11;
    s.build();
    sets.push(s); }

  await breath();
  /* ——— 5. The trailer ——— */
  { const s = new Set1(4);
    // A painted night behind it, because sets lie
    const night = paint(1400, 900, (g, w, h) => {
      const f = g.createLinearGradient(0, 0, 0, h);
      f.addColorStop(0, '#1c1a38');
      f.addColorStop(0.62, '#4b3157');
      f.addColorStop(1, '#a85a45');
      g.fillStyle = f;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 130; i += 1) { g.fillStyle = rgb('255,236,190', 0.25 + next() * 0.75); const r = 1 + next() * 2.6; g.beginPath(); g.arc(next() * w, next() * h * 0.62, r, 0, TAU); g.fill(); }
      g.fillStyle = '#ffdf96';
      g.beginPath();
      g.arc(1130, 150, 74, 0, TAU);
      g.fill();
      g.fillStyle = '#221e3c';
      g.beginPath();
      g.arc(1098, 132, 66, 0, TAU);
      g.fill();
      age(g, w, h, 0.3);
    });
    s.flat(night, 9.8, 7.0, 1.7, -3.9);
    s.studs(3.2, 7.6, 7.2, -4.6);
    s.stand(7.4, 0.2, 4.0, -0.8);
    const shell = std({ color: '#d5d0c6', metalness: 0.72, roughness: 0.34, envMapIntensity: 2.2, roughnessMap: brushed(next, [6, 1]), bumpMap: brushed(next, [6, 1]), bumpScale: 0.3 });
    const long = new CapsuleGeometry(1.66, 5.3, 14, 36);
    s.add(shell, put(long, 2.95, 2.42, -2.0, 0, 0, Math.PI / 2));
    s.add(steel, ...[0.6, 1.9, 3.2, 4.5, 5.6].map((x) => put(new RingGeometry(1.655, 1.675, 48), x, 2.42, -2.0, 0, Math.PI / 2, 0)));
    s.add(gold, box(6.6, 0.16, 0.03, 2.95, 1.62, -0.55));
    s.add(coal, box(6.4, 0.3, 2.4, 2.95, 0.74, -2.0), box(1.0, 0.12, 0.9, 4.25, 0.42, -0.1), box(0.9, 0.4, 0.05, 4.25, 0.2, -0.1));
    for (const x of [1.2, 5.7]) { s.add(cable, put(new CylinderGeometry(0.52, 0.52, 0.3, 28), x, 0.52, -0.72, Math.PI / 2)); s.add(steel, put(new CylinderGeometry(0.27, 0.27, 0.33, 20), x, 0.52, -0.71, Math.PI / 2)); }
    // The door with his name on it, and a warm window
    const name = paint(400, 760, (g, w, h) => { g.fillStyle = '#26221d'; g.fillRect(0, 0, w, h); g.strokeStyle = GOLD; g.lineWidth = 9; g.strokeRect(20, 20, w - 40, h - 40); g.fillStyle = GOLD; g.translate(w / 2, 235); g.beginPath(); for (let i = 0; i < 10; i += 1) { const r = i % 2 ? 50 : 116; const a = -Math.PI / 2 + (i * Math.PI) / 5; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.setTransform(1, 0, 0, 1, 0, 0); words(g, 'Flare', w / 2, 470, 112, '#fff', 'center'); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(60, 520, w - 120, 4); g.fillStyle = '#d9d2c4'; g.beginPath(); g.arc(w - 74, 420, 13, 0, TAU); g.fill(); });
    s.mesh(new RoundedBoxGeometry(1.36, 2.62, 0.1, 3, 0.045), steel, 4.25, 2.2, -0.4);
    s.mesh(new PlaneGeometry(1.24, 2.48), std({ map: name, roughness: 0.6 }), 4.25, 2.2, -0.345);
    const curtain = paint(400, 240, (g, w, h) => { g.fillStyle = '#ffd27a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 16; i += 1) { g.fillStyle = i % 2 ? '#c96a1c' : '#e08a35'; const x = (i / 16) * w; if (x < w * 0.3 || x > w * 0.66) g.fillRect(x, 0, w / 16 + 1, h); } });
    s.mesh(new RoundedBoxGeometry(1.36, 0.98, 0.12, 3, 0.05), steel, 5.95, 2.86, -0.42);
    s.add(s.glow('#ffffff', 1.25, { map: curtain, emissiveMap: curtain, color: '#ffffff' }), put(new PlaneGeometry(1.2, 0.82), 5.95, 2.86, -0.35));
    s.aura('#ffa63a', 0.4, [[5.95, 2.86, -0.2, 1.5]]);
    // The awning, a folding chair, and a string of bulbs
    for (let i = 0; i < 8; i += 1) s.add(i % 2 ? cream : gold, box(0.5, 0.05, 1.9, 3.35 + i * 0.5, 3.92, 0.28, 0.2));
    s.add(black, rod(0.035, 3.7, 3.14, 1.86, 1.18), rod(0.035, 3.7, 7.05, 1.86, 1.18));
    const string = [];
    for (let i = 0; i < 12; i += 1) string.push([3.2 + i * 0.35, 3.52 - Math.sin((i / 11) * Math.PI) * 0.22, 1.24]);
    s.add(s.glow('#ffc566', 5), ...string.map((p) => put(new SphereGeometry(0.065, 10, 8), ...p)));
    s.aura('#ffa63a', 0.8, string.map(([x, y, z]) => [x, y, z + 0.05, 0.4]));
    s.add(wood, ...[[5.5, 0.5, 0.42], [6.5, 0.5, 0.42]].flatMap(([x, y, z]) => [box(0.07, 1.5, 0.07, x, y, z, 0.62), box(0.07, 1.5, 0.07, x, y, z, -0.62)]), box(1.1, 0.07, 0.07, 6.0, 1.08, 0.86), box(1.1, 0.07, 0.07, 6.0, 1.08, -0.02), box(0.07, 1.0, 0.07, 5.5, 1.5, -0.1), box(0.07, 1.0, 0.07, 6.5, 1.5, -0.1));
    s.add(coal, box(1.0, 0.04, 0.86, 6.0, 1.06, 0.42), box(0.98, 0.42, 0.04, 6.0, 1.78, -0.1));
    let still = 0;
    let down = false;
    s.live = (dt) => {
      const f = host.cueStage;
      if (!s.on || !f) { still = 0; down = false; return; }
      still += dt;
      // Goes quiet, and he nods off. Move, and he is up.
      if (stirred && down && still > 2) { down = false; still = 0; f.pose('stand'); f.hop(0.9); } else if (!down && still > (s.slept ? 5 : 0.5)) { down = true; still = 0; s.slept = true; f.pose('sleep'); }
      stirred = false;
    };
    s.script = [[0, () => { s.slept = false; }]];
    s.build();
    sets.push(s); }

  const his = contact({ power: 0.85, tint: '.10, .035, .01', long: 1.7 });
  const spots = sets.map((_, i) => { const t = tape('#efe0c0'); t.position.x = i * GAP; scene.add(t); return t; });
  scene.add(his);

  frame.prepend(canvas);
  aims.forEach((a) => frame.append(a.dot));
  const oldRadius = frame.style.borderRadius;

  /* The pictures and the page can be moved by a finger, a wheel or a mouse. Any of them wakes him. */
  let stirred = false;
  const stir = () => { stirred = true; };
  addEventListener('pointermove', stir, { passive: true });
  addEventListener('scroll', stir, { passive: true });
  // The flash belongs to the first set
  let flash = 0;
  const pop = (e) => { if (e.detail && e.detail.flash) flash = 1; };
  host.addEventListener('cue:clap', pop);

  let x = -1;
  let v = 0;
  let face = 0;
  let walking = false;
  let now1 = -1;
  let since = 0;
  let cued = 0;
  let split = false;
  let left = false; // he walked off before he had finished what he does at this set
  let told = 0; // how long he has been at it
  let cut = 0;
  let rested = 0;
  let line0 = 0;

  function where() {
    const line = split ? frame.getBoundingClientRect().bottom + (innerHeight - frame.getBoundingClientRect().bottom) / 2 : innerHeight / 2;
    const at = stops.map((s) => { const r = s.getBoundingClientRect(); return r.top + r.height / 2; });
    if (at[0] >= line) return 0;
    for (let i = 0; i < at.length - 1; i += 1) if (at[i + 1] >= line) { const t = (line - at[i]) / (at[i + 1] - at[i]); return i + smooth(0.34, 0.72, t); }
    return at.length - 1;
  }

  return {
    scene, camera, cap: phone ? 1.75 : 1.6, exposure: 0.98, watch: canvas, textures: [builder, invoice, receipt, card, ground],
    size() { split = innerWidth <= 900; mark.size(); },
    tick(dt, now) {
      const spot = where();
      // Nobody is moving the page: he walks on to the closest set instead of waiting out in the open.
      if (Math.abs(spot - line0) > 0.0004) rested = 0; else rested += dt;
      line0 = spot;
      const goal = (rested > 0.3 ? Math.round(spot) : spot) * GAP;
      if (x < 0) x = goal;
      const f = host.cueStage;
      const alive = !!f && f.live;
      if (alive) {
        // A thumb throws the page to the next set in a blink. He takes the time it takes to walk there, and only hurries when
        // he is more than one set behind.
        const pace = Math.min(HURRY, STROLL + Math.max(0, Math.abs(goal - x) - GAP * 1.1) * 0.6);
        const steps = Math.max(1, Math.round(dt / 0.008));
        for (let i = 0; i < steps && dt > 0; i += 1) {
          const h = dt / steps;
          v += (clamp((goal - x) * 3.4, -pace, pace) - v) * (1 - Math.exp(-h * 9));
          x += v * h;
        }
        if (Math.abs(goal - x) < 0.004 && Math.abs(v) < 0.02) { x = goal; v = 0; }
      } else {
        // While he is only a picture he can't walk, so the film cuts to the next set, the way films do. He never slides.
        const next = Math.round(goal / GAP) * GAP;
        v = 0;
        if (Math.abs(next - x) > 0.01 && cut <= 0) cut = 0.36;
        if (cut > 0) { const was = cut; cut -= dt; if (was > 0.18 && cut <= 0.18) x = next; }
      }
      canvas.style.opacity = cut > 0 ? String(Math.min(1, Math.abs(cut - 0.18) / 0.16).toFixed(2)) : '';
      mark.at.x = x;
      mark.place();
      sun.position.set(x - 13, 11.5, 17);
      sun.target.position.set(x + 1, 1.5, -1);
      rim.position.set(x + 7, 5, -6);
      rim.target.position.set(x, 0, 0);
      sky.position.set(x, 0, -70);
      const vw = mark.view;
      const far = (19.2 + 70) / 19.2;
      sky.scale.set((vw.right - vw.left) * far * 1.02, 46 * 1.0, 1);
      sky.position.x = x + ((vw.left + vw.right) / 2 + 0.04) * far;
      sky.position.y = 19;
      sky.material.uniforms.drift.value = x * 0.03 + now * 0.004;
      const dusk = smooth(GAP * 1.4, GAP * 4, x);
      sky.material.uniforms.dusk.value = dusk;
      sun.intensity = 2.7 - 1.35 * dusk;
      sun.color.setRGB(1, 0.58 - 0.17 * dusk, 0.24 - 0.12 * dusk);
      air.intensity = 0.8 - 0.3 * dusk;
      scene.fog.color.setRGB(mix(0.88, 0.5, dusk), mix(0.4, 0.13, dusk), mix(0.1, 0.09, dusk));
      warm.emissiveIntensity = 1 + 3 * dusk;
      wash.uniforms.on.value = 0.2 + 0.6 * dusk;

      /* Which set we are at, and whether we have stopped there */
      const near = Math.round(x / GAP);
      const off = Math.abs(x - near * GAP);
      const there = off < 0.55 && Math.abs(v) < 5 ? near : -1;
      if (there !== now1 && (there >= 0 || off > 1.5)) {
        if (now1 >= 0) sets[now1].on = false;
        now1 = there;
        since = 0;
        told = 0;
        cued = 0;
        left = false;
        if (there >= 0) { sets[there].on = true; lamp.position.set(there * GAP - 3.5, 8.6, 8); lamp.target.position.set(there * GAP + 2.6, 2.4, -2.2); fill.position.set(there * GAP + 4.4, 5.4, 1.6); }
        stops.forEach((s, i) => s.classList.toggle('is-now', i === near));
      }
      since += dt;
      sets.forEach((s, i) => {
        const want = s.on ? 1 : 0;
        // On with a snap, the way a breaker does it. Off like a dimmer.
        const t = since;
        const k = want ? (t < 0.05 ? 0 : t < 0.11 ? 0.7 : t < 0.17 ? 0.15 : 1) : 0;
        s.lit += (k - s.lit) * (want ? 1 - Math.exp(-dt * 60) : 1 - Math.exp(-dt * 5));
        s.g.visible = Math.abs(x - i * GAP) < GAP * 1.35;
        spots[i].visible = s.g.visible;
        if (!s.g.visible) return;
        s.lights.forEach((set) => set(s.lit));
        s.live(dt, s.lit);
      });
      const lit = now1 >= 0 ? sets[now1].lit : Math.max(...sets.map((s) => s.lit));
      flash *= Math.exp(-dt * 9);
      lamp.intensity = 78 * lit + 420 * flash;
      fill.intensity = 6.5 * lit;

      if (f) {
        /* He walks when the ground moves, from the first bit of it to the last, and never while it is still */
        const go = Math.abs(v) > (walking ? 0.3 : 0.45);
        if (go !== walking) { walking = go; if (go) { left = true; f.pose('walk'); } else f.pose('stand'); }
        else if (go && f.name !== 'walk') f.pose('walk');
        const dir = v < 0 ? 1 : 0;
        const turn = walking ? (dir ? -2.15 : 0.18) : 0;
        face += (turn - face) * (1 - Math.exp(-dt * 9));
        f.turn = face;
        // A step for every bit of ground that goes by, so his feet stay with it
        if (walking) f.t += dt * (clamp(Math.abs(v) / STEP, 0.55, QUICK) - 1);
        if (now1 >= 0 && !walking) {
          const s = sets[now1];
          if (left) { left = false; told = 0; cued = 0; }
          told += dt;
          while (s.script && cued < s.script.length && told > s.script[cued][0]) { s.script[cued][1](f); cued += 1; }
          if (s.again && told > s.again) { told = 0.4; cued = 0; }
        }
      }
      his.position.x = x + 0;
      his.material.uniforms.up.value = mark.hold();
      if (sets[1].on) aims.forEach((a) => { const [px, py] = mark.spot(a.at); a.dot.style.transform = `translate(${px.toFixed(1)}px, ${py.toFixed(1)}px)`; });
      return true;
    },
    off() {
      removeEventListener('pointermove', stir);
      removeEventListener('scroll', stir);
      host.removeEventListener('cue:clap', pop);
      aims.forEach((a) => a.dot.remove());
      frame.style.borderRadius = oldRadius;
      if (host.cueStage) { host.cueStage.turn = 0; host.cueStage.pose('stand'); }
      mark.off();
    },
    /** For looking at one moment: which set, and how long he has been there. */
    go: (i, t) => { x = i * GAP; v = 0; now1 = -1; since = 0; told = 0; cued = 0; sets.forEach((s) => { s.on = false; }); return t; },
  };
}
