/**
 * Premiere night. A red carpet unrolls toward you in front of a velvet curtain and an arch of warm bulbs, and Flare is on
 * his mark at the end of it. Whatever jacket he puts on relights the whole room. Asking for your picture sets off the
 * photographers, one soft flash after another, never more than three in any second. As you scroll on, the curtain parts and
 * the light behind it becomes the next part of the page.
 */
import { AdditiveBlending, BufferAttribute, CatmullRomCurve3, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, HemisphereLight, LatheGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, FONT, paint, put, rod, type, weld } from './kit.js';
import { clamp, contact, dice, Mark, mix, smooth, tape } from './mark.js';

const TAU = Math.PI * 2;
const WIDE = 17;
const HIGH = 12;
const BACK = -4.4;
const RUG = 2.15;
const END = 14;

/* What each jacket does to the room: the main light, the light from behind, the bulbs, the beams, and how much of each. */
const LOOKS = {
  cream: { key: '#fff1dc', back: '#ffd9a0', bulb: '#ffc36a', beam: '#fff0da', k: 0.86, b: 0.45, g: 0.85, s: 0.62, haze: '#3a1a12', h: 0.3 },
  black: { key: '#ffcf8a', back: '#ffa51e', bulb: '#ffb23c', beam: '#ffb23c', k: 0.24, b: 1.75, g: 0.95, s: 0.5, haze: '#241204', h: 0.24 },
  gold: { key: '#ffc04a', back: '#ffb52e', bulb: '#ffc552', beam: '#ffbf45', k: 1.15, b: 1.15, g: 1.4, s: 1.05, haze: '#6a3a06', h: 0.85 },
  carpet: { key: '#ff4a36', back: '#ff2a1a', bulb: '#ff8a4a', beam: '#ff3020', k: 0.85, b: 0.95, g: 0.8, s: 0.85, haze: '#5a0608', h: 0.75 },
};
const GRAIN = 'float grain(vec2 p){ return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }';
const LIGHTS = 'uniform vec3 key; uniform vec3 back; uniform vec3 haze; uniform float flash; uniform float flood; uniform float time;';

/** Heavy velvet. One half of the curtain, gathered into folds. It opens from the middle, and the hem follows late. */
const VELVET_V = `uniform float side; uniform float open; uniform float speed; uniform float time; varying vec3 vN; varying vec3 vW; varying vec2 vU; varying float vFold;
  void main(){ float u = uv.x; float v = uv.y; float o = clamp(open - speed * (1. - v) * .055, 0., 1.02); float n = 15.; float w = ${WIDE.toFixed(1)} * (1. - .87 * o); float inner = ${WIDE.toFixed(1)} * .87 * o; float A = .20 + .30 * o;
    float ph = u * n * 6.28318 + sin(v * 2.6 + u * 11.) * .42 + sin(u * 37.) * .5 + sin(time * .6 + u * 9.) * .10; float fold = sin(ph) + .28 * sin(ph * 2. + 1.); float z = A * fold + sin(time * .5 + u * 6. + v * 3.) * .05; float dz = A * (cos(ph) + .56 * cos(ph * 2. + 1.)) * n * 6.28318 / w;
    vec3 p = vec3(side * (inner + u * w), v * ${HIGH.toFixed(1)}, ${BACK.toFixed(1)} + z); vN = normalize(vec3(-dz * side * .34, .0, 1.)); vW = p; vU = uv; vFold = fold; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`;
const VELVET_F = `precision highp float; ${LIGHTS} ${GRAIN} varying vec3 vN; varying vec3 vW; varying vec2 vU; varying float vFold; uniform float calm;
  void main(){ vec3 n = normalize(vN); vec3 red = vec3(.27, .005, .009); float ao = mix(.12, 1., smoothstep(-1.1, 1.0, vFold));
    float pool = exp(-(vW.x * vW.x) / 26. - (vW.y - 3.2) * (vW.y - 3.2) / 22.); float foot = smoothstep(0., 1.6, vW.y) * .6 + .4; float up = .30 + .70 * exp(-max(vW.y - 5., 0.) * .32);
    float dif = max(dot(n, normalize(vec3(-.55, .35, .75))), 0.); float sheen = pow(1. - max(n.z, 0.), 1.7); float side = max(dot(n, normalize(vec3(.92, 0., .40))), 0.);
    vec3 c = red * key * (dif * dif * 2.1 + .16) * (.20 + 1.55 * pool); c += (red * 1.6 + .02) * back * sheen * (.35 + .9 * pool) * .9; c += back * vec3(1., .42, .30) * pow(side, 7.) * .16 * (.4 + pool); c += red * haze * 1.4; c *= ao * foot * up;
    c += red * flash * (.8 * dif + .2);
    // Gold along the edge where the halves meet, and a fringe at the hem
    float trim = max(smoothstep(.0048, .0036, vU.x), smoothstep(.052, .046, vU.y)); float thread = .55 + .45 * sin(vU.x * 1500.) * step(vU.y, .05); c = mix(c, vec3(.95, .52, .09) * (key * .5 + back * .35 + .04) * (dif * .8 + .25) * ao * thread, trim);
    // Quieter where the words are
    c *= mix(1., smoothstep(-13., -3.4, vW.x) * .82 + .18, calm); c = 1. - exp(-c * 1.9); c = mix(c, vec3(1., .445, 0.), flood * .10 * ao);
    gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 110.; }`;

/** The floor: black lacquer that turns to gold light at the end. And the carpet on it. */
const FLOOR_F = `precision highp float; ${LIGHTS} ${GRAIN} varying vec3 vW; uniform float calm;
  void main(){ vec2 p = vW.xz; float r = length(p / vec2(4.4, 3.6)); vec3 c = vec3(.012, .009, .008) + vec3(.055, .040, .030) * key * exp(-r * r * .8) + haze * .05 * exp(-abs(p.x) * .16); c += back * vec3(.16, .07, .04) * exp(-(vW.z - (${BACK.toFixed(1)})) * .55) * .5; c *= mix(1., smoothstep(-13., -3.4, vW.x) * .82 + .18, calm);
    c = 1. - exp(-c * 1.6); c += flash * vec3(.05, .045, .04); c = mix(c, vec3(1., .445, 0.), flood); gl_FragColor = vec4(c, mix(.80, 1., flood));
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy + 5.) - .5) / 120.; }`;
const RUG_F = `precision highp float; ${LIGHTS} ${GRAIN} varying vec3 vW; uniform float front; float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  void main(){ if (vW.z > front) discard; float x = abs(vW.x); float r = length(vec2(vW.x, vW.z) / vec2(4.6, 5.2)); float pile = .86 + .28 * (hash(floor(vW.xz * vec2(46., 20.))) - .5); float light = .22 + 1.45 * exp(-r * r * .75);
    vec3 red = vec3(.30, .005, .008); vec3 c = red * (key * light * 1.15 + back * .34 * exp(-(vW.z + 4.) * .25) + haze * .9) * pile; float edge = smoothstep(${(RUG - 0.17).toFixed(2)}, ${(RUG - 0.15).toFixed(2)}, x) * smoothstep(${(RUG - 0.06).toFixed(2)}, ${(RUG - 0.08).toFixed(2)}, x); c = mix(c, vec3(.95, .52, .09) * (key * light * .7 + back * .2), edge); c *= smoothstep(-.02, .5, front - vW.z) * .5 + .5; c += red * flash * .7;
    float away = smoothstep(${END.toFixed(1)}, 3., vW.z); c *= mix(.16, 1., away); c = 1. - exp(-c * 1.9); c = mix(c, vec3(1., .445, 0.), flood); gl_FragColor = vec4(c, 1.);
    #include <colorspace_fragment>
    gl_FragColor.rgb += (grain(gl_FragCoord.xy + 9.) - .5) / 120.; }`;
const WORLD_V = 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }';

export default async function premiere({ el, canvas, phone, env, wake }) {
  await type();
  const stick = el.querySelector('.fl-premiere__stick');
  const host = el.querySelector('.cx-cue');
  const words1 = el.querySelector('.fl-premiere__words');
  const next = dice(31);
  const scene = new Scene();
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  const mark = new Mark({ el, canvas, camera });
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  const u = { key: { value: new Color() }, back: { value: new Color() }, haze: { value: new Color() }, flash: { value: 0 }, flood: { value: 0 }, time: { value: 0 }, calm: { value: 1 } };

  /* ——— What is behind the curtain: the gold of the part that comes next ——— */
  const next1 = new Mesh(new PlaneGeometry(60, 26), new ShaderMaterial({ toneMapped: false, uniforms: { ...u, open: { value: 0 } }, vertexShader: WORLD_V, fragmentShader: `precision highp float; varying vec3 vW; uniform float open; ${GRAIN} void main(){ vec3 g = vec3(1., .445, 0.); float d = length((vW.xy - vec2(0., 3.)) / vec2(6., 5.)); vec3 c = g * mix(.92, 1., open) + vec3(1., .78, .36) * exp(-d * d) * .32 * (1. - open); gl_FragColor = vec4(min(c, 1.), 1.);\n#include <colorspace_fragment>\n gl_FragColor.rgb += (grain(gl_FragCoord.xy) - .5) / 200.; }` }));
  next1.position.set(0, 6, BACK - 1.2);
  scene.add(next1);
  const halves = [-1, 1].map((side) => {
    const m = new Mesh(new PlaneGeometry(1, 1, phone ? 220 : 360, 10), new ShaderMaterial({ toneMapped: false, side: DoubleSide, uniforms: { ...u, side: { value: side }, open: { value: 0 }, speed: { value: 0 } }, vertexShader: VELVET_V, fragmentShader: VELVET_F }));
    m.frustumCulled = false;
    scene.add(m);
    return m;
  });

  /* ——— Floor and carpet ——— */
  const floor = new Mesh(new PlaneGeometry(60, END - BACK + 6), new ShaderMaterial({ toneMapped: false, transparent: true, uniforms: u, vertexShader: WORLD_V, fragmentShader: FLOOR_F }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = (END + BACK) / 2 + 2.6;
  floor.renderOrder = 1;
  const ruf = { ...u, front: { value: BACK } };
  const rug = new Mesh(new PlaneGeometry(RUG * 2, END - BACK), new ShaderMaterial({ toneMapped: false, uniforms: ruf, vertexShader: WORLD_V, fragmentShader: RUG_F, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, transparent: true }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0, 0.008, (END + BACK) / 2);
  rug.renderOrder = 2;
  const pileMat = new MeshStandardMaterial({ color: '#7a0a10', roughness: 1 });
  const roll = new Mesh(put(new CylinderGeometry(1, 1, RUG * 2, 40), 0, 0, 0, 0, 0, Math.PI / 2), pileMat);
  roll.renderOrder = 3;
  scene.add(floor, rug, roll);

  /* ——— The arch and its bulbs ——— */
  const arch = new Group();
  scene.add(arch);
  const brass = new MeshStandardMaterial({ color: '#ffae2b', metalness: 0.85, roughness: 0.3, envMapIntensity: 1.4 });
  const ebony = new MeshStandardMaterial({ color: '#17110c', roughness: 0.45, metalness: 0.3 });
  const R = 4.05;
  const CY = 2.95;
  const Z = -2.9;
  // Along the leg, over the top, and down the other leg. t runs 0 to 1.
  const leg = CY;
  const curve = Math.PI * R;
  const long = leg * 2 + curve;
  const along = (t, off = 0) => { const s = t * long; const r = R + off; if (s < leg) return [-r, s]; if (s > leg + curve) return [r, long - s]; const a = Math.PI - (s - leg) / R; return [Math.cos(a) * r, CY + Math.sin(a) * r]; };
  const band = (off, w, d, mat, z) => { const g = []; const n = 96; for (let i = 0; i < n; i += 1) { const [x0, y0] = along(i / n, off); const [x1, y1] = along((i + 1) / n, off); g.push(box(w, Math.hypot(x1 - x0, y1 - y0) * 1.03, d, (x0 + x1) / 2, (y0 + y1) / 2, z, 0, 0, Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2)); } arch.add(new Mesh(weld(g), mat)); };
  band(0, 0.86, 0.34, ebony, Z);
  band(-0.44, 0.09, 0.46, brass, Z);
  band(0.44, 0.09, 0.46, brass, Z);
  const plinth = [];
  for (const s of [-1, 1]) plinth.push(box(1.25, 0.34, 0.8, s * R, 0.17, Z), box(1.08, 0.14, 0.66, s * R, 0.41, Z));
  arch.add(new Mesh(weld(plinth), brass));
  // His name over the middle
  const plate = paint(900, 250, (g, w, h) => { g.fillStyle = '#17110c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffc55a'; g.font = `800 176px ${FONT}`; g.letterSpacing = '-7px'; g.textAlign = 'center'; g.fillText('Flare', w / 2 - 4, 186); });
  arch.add(new Mesh(box(2.75, 0.94, 0.3, 0, CY + R + 0.08, Z + 0.16), brass));
  const nameMat = new MeshStandardMaterial({ map: plate, emissiveMap: plate, emissive: '#ffffff', emissiveIntensity: 1.1, roughness: 0.5 });
  const name = new Mesh(new PlaneGeometry(2.6, 0.79), nameMat);
  name.position.set(0, CY + R + 0.08, Z + 0.325);
  arch.add(name);
  const count = 53;
  const spots = [];
  for (let i = 0; i < count; i += 1) { const t = (i + 0.5) / count; const [x, y] = along(t); if (Math.abs(x) < 1.5 && y > CY) continue; spots.push([x, y, Z + 0.25, i]); }
  for (let i = 0; i < 9; i += 1) spots.push([-1.24 + i * 0.31, CY + R + 0.64, Z + 0.2, i * 3]);
  const bulbUni = { tint: { value: new Color() }, power: { value: 1 }, time: u.time };
  const CHASE = 'float glow = .74 + .26 * sin(time * 2.4 - phase * 1.0472);';
  const tagged = (geo, phase) => { const a = new Float32Array(geo.attributes.position.count).fill(phase); geo.setAttribute('phase', new BufferAttribute(a, 1)); return geo; };
  const bulbGeo = mergeGeometries(spots.map(([x, y, z, p]) => tagged(put(new SphereGeometry(0.105, 14, 10), x, y, z), p)));
  const bulbMat = new ShaderMaterial({ toneMapped: false, uniforms: bulbUni, vertexShader: `attribute float phase; uniform float time; varying float vG; varying vec3 vN; void main(){ ${CHASE} vG = glow; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: 'varying float vG; varying vec3 vN; uniform vec3 tint; uniform float power; void main(){ float f = max(normalize(vN).z, 0.); vec3 c = mix(tint, vec3(1., .96, .86), f * f) * vG * (.55 + .7 * power); gl_FragColor = vec4(1. - exp(-c * 1.8), 1.);\n#include <colorspace_fragment>\n}' });
  arch.add(new Mesh(bulbGeo, bulbMat));
  const haloMat = (scale) => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: { ...bulbUni, dim: { value: scale } }, vertexShader: `attribute float phase; uniform float time; varying float vG; varying vec2 vUv; void main(){ ${CHASE} vG = glow; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`, fragmentShader: 'varying float vG; varying vec2 vUv; uniform vec3 tint; uniform float power; uniform float dim; void main(){ float d = length(vUv - .5) * 2.; float a = pow(max(0., 1. - d), 2.6); gl_FragColor = vec4(tint * a * vG * power * dim, 1.); }' });
  const haloGeo = mergeGeometries(spots.map(([x, y, z, p]) => tagged(put(new PlaneGeometry(1.5, 1.5), x, y, z + 0.12), p)));
  const halos = new Mesh(haloGeo, haloMat(0.34));
  halos.renderOrder = 6;
  arch.add(halos);
  // The same bulbs upside down under the floor, which is just glossy enough to show them
  const mirror = new Group();
  mirror.scale.y = -1;
  mirror.add(new Mesh(bulbGeo, bulbMat), new Mesh(haloGeo, haloMat(0.3)));
  mirror.children.forEach((m) => { m.renderOrder = 0; });
  arch.add(mirror);

  /* ——— Gold posts and velvet ropes down both sides ——— */
  const post = [[0, 0], [0.34, 0], [0.34, 0.05], [0.26, 0.09], [0.07, 0.13], [0.052, 0.2], [0.052, 1.6], [0.1, 1.64], [0.1, 1.74], [0.06, 1.78], [0.05, 1.82], [0.12, 1.9], [0.135, 1.98], [0.1, 2.07], [0, 2.1]].map(([r, y]) => new Vector2(r, y));
  const posts = [];
  const ropes = [];
  const rows = [-1.5, 1.2, 4.1, 7.2, 10.4];
  for (const s of [-1, 1]) rows.forEach((z, i) => { const x = s * (2.95 + i * 0.05); posts.push(put(new LatheGeometry(post, 26), x, 0, z)); if (i) { const z0 = rows[i - 1]; const x0 = s * (2.95 + (i - 1) * 0.05); ropes.push(new TubeGeometry(new CatmullRomCurve3([[0, 1.68], [0.14, 1.36], [0.36, 1.08], [0.5, 1.0], [0.64, 1.08], [0.86, 1.36], [1, 1.68]].map(([t, y]) => new Vector3(mix(x0, x, t), y, mix(z0, z, t)))), 30, 0.075, 10)); } });
  const poles = new Mesh(weld(posts), brass);
  const rope = new Mesh(weld(ropes), new MeshStandardMaterial({ color: '#8f0c14', roughness: 0.85 }));
  scene.add(poles, rope);

  /* ——— The photographers: cameras on tripods, out in the dark ——— */
  const tall = innerWidth <= 900;
  const press = tall ? [[-3.32, 1.75, -2.0], [3.3, 1.95, -2.1], [-3.12, 2.6, -2.5], [3.12, 2.9, -2.6], [-3.4, 1.2, -1.2], [3.4, 1.25, -1.3]] : [[-3.95, 2.35, 0.5], [4.0, 2.7, 0.2], [-4.75, 3.15, -1.0], [5.0, 2.1, 1.6], [4.75, 3.4, -1.2]];
  const gears = [[], []];
  press.forEach(([x, y, z]) => {
    const gear = gears[x < 0 ? 0 : 1];
    const face = Math.atan2(-x, 6 - z) * 0.8;
    const on = (g) => put(put(g, 0, 0, 0, 0, face, 0), x, y, z);
    gear.push(on(box(0.62, 0.42, 0.3)), on(put(new CylinderGeometry(0.15, 0.17, 0.3, 18), 0, -0.02, 0.28, Math.PI / 2)), on(box(0.3, 0.17, 0.2, 0, 0.29, 0)), on(box(0.4, 0.26, 0.14, 0, 0.5, 0.02)));
    if (!tall) for (let i = 0; i < 3; i += 1) { const a = 0.5 + (i * TAU) / 3; gear.push(rod(0.024, y * 1.06, x + Math.sin(a) * y * 0.15, y * 0.5 - 0.12, z + Math.cos(a) * y * 0.15, Math.cos(a) * -0.3, 0, Math.sin(a) * 0.3)); }
  });
  const bodies = new MeshStandardMaterial({ color: '#1a1612', roughness: 0.4, metalness: 0.5 });
  const crews = gears.map((g) => { const m = new Mesh(weld(g), bodies); scene.add(m); return m; });
  const pops = press.map(([x, y, z]) => { const m = new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: AdditiveBlending, toneMapped: false, uniforms: { on: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; uniform float on; void main(){ float r = length(vQ); float a = atan(vQ.y, vQ.x); float ray = pow(abs(cos(a * 4.)), 24.) * exp(-r * 4.2) + pow(abs(cos(a * 4. + 1.57)), 40.) * exp(-r * 6.) * .6; float g = exp(-r * r * 26.) + .34 * exp(-r * 4.6); gl_FragColor = vec4(vec3(1., .95, .86) * (g + ray * .8) * on * smoothstep(1., .5, r), 1.); }' })); m.scale.setScalar(tall ? 3.2 : 4.6); m.position.set(x, y + 0.5, z + 0.2); m.renderOrder = 12; m.visible = false; scene.add(m); return { m, t: 9 }; });

  /* ——— Beams in the air ——— */
  const beamUni = { tint: { value: new Color() }, power: { value: 0 }, time: u.time };
  const beams = [[-7.5, 0.34, 0.0], [-3.4, 0.16, 1.7], [3.6, -0.17, 3.1], [8, -0.36, 4.4]].map(([x, lean, phase]) => {
    const g = new PlaneGeometry(1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const top = p.getY(i) > 0; p.setXYZ(i, p.getX(i) * (top ? 0.5 : 4.4), top ? 0 : -15, 0); }
    const m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, toneMapped: false, uniforms: beamUni, vertexShader: 'varying vec2 vUv; varying float vW; void main(){ vUv = uv; vW = mix(4.4, .5, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `precision highp float; varying vec2 vUv; varying float vW; uniform vec3 tint; uniform float power; uniform float time; ${GRAIN} void main(){ float a = abs(vUv.x - .5) * 2.; float b = pow(max(0., 1. - a), 1.5) * smoothstep(0., .45, vUv.y) * (.35 + .65 * vUv.y); gl_FragColor = vec4(tint * b * power * .15 + (grain(gl_FragCoord.xy) - .5) * .006 * b, 1.); }` }));
    m.position.set(x, 12.5, -3.4);
    m.renderOrder = 5;
    scene.add(m);
    return { m, lean, phase };
  });

  const front = new DirectionalLight('#ffffff', 1);
  front.position.set(-4, 8.5, 8);
  const behind = new DirectionalLight('#ffffff', 1);
  behind.position.set(5, 6, -7);
  const behind2 = new DirectionalLight('#ffffff', 1);
  behind2.position.set(-6, 5, -6);
  scene.add(front, behind, behind2, new HemisphereLight('#ffe6c8', '#3a0c0a', 0.35));

  const spot = tape('#ffb84a', 0.8);
  spot.children.forEach((/** @type {any} */ m) => { m.renderOrder = 4; m.material.transparent = true; });
  spot.position.y = 0.012;
  const his = contact({ power: 0.9, long: 1.4 });
  his.position.y = 0.03;
  his.renderOrder = 5;
  scene.add(spot, his);

  stick.querySelector('.fl-premiere__stage').prepend(canvas);

  /* ——— The light follows the jacket ——— */
  const now = {};
  const goal = {};
  const read = () => { const o = (() => { try { return JSON.parse(localStorage.getItem('cf-flare-v1') || '{}').jacket; } catch { return 'cream'; } })(); dressed(o); };
  const dressed = (jacket) => { const l = LOOKS[jacket] || LOOKS.cream; for (const k of ['key', 'back', 'bulb', 'beam', 'haze']) goal[k] = new Color(l[k]); for (const k of ['k', 'b', 'g', 's', 'h']) goal[k] = l[k]; wake(); };
  read();
  for (const k of Object.keys(goal)) now[k] = goal[k].isColor ? goal[k].clone() : goal[k];
  const look = (e) => { dressed(e.detail && e.detail.jacket); hum = 1; };
  let hum = 0;
  document.addEventListener('cf:look', look);

  /* ——— Flashes. Every one that goes off is written down, and a new one waits its turn: three in any second, never more. ——— */
  const went = [];
  const due = [];
  let clock = 0;
  const room = (t) => { while (went.length && t - went[0] > 1.05) went.shift(); const s = host.cueStage; const his1 = s && s.snapT !== undefined && s.snapT < 0.7 ? 1 : 0; return went.length + his1 < 3; };
  const his2 = (e) => {
    if (!e.detail || !e.detail.flash) return;
    went.push(clock);
    if (due.length) return;
    // His flash is the first. The others answer it from side to side.
    const order = press.map((_, i) => i).filter((i) => press[i][0] > 0 || crews[0].visible).sort(() => next() - 0.5);
    order.slice(0, 6).forEach((i, n) => due.push([clock + 0.4 * (n + 1), i]));
  };
  host.addEventListener('cue:clap', his2);

  let far = 1;
  let at = -1;
  let speed = 0;
  let out = 0;
  let going = false;
  let waving = null;

  return {
    scene, camera, cap: phone ? 1.5 : 1.5, exposure: 1.05, watch: stick,
    size(w, h) {
      // On a phone the words sit at the bottom, and he gets the room above them
      if (innerWidth <= 900) {
        const head = parseFloat(getComputedStyle(el).getPropertyValue('--cx-head')) || 62;
        const floorAt = words1.getBoundingClientRect().top - stick.getBoundingClientRect().top;
        const all = (floorAt - head) / 7.45;
        const unit = Math.min(all < 40 ? (floorAt - head) / 6.1 : all, (w * 1.1) / 7.9);
        stick.style.setProperty('--s', `${(unit * 6.426).toFixed(1)}px`);
        stick.style.setProperty('--floor', `${floorAt.toFixed(0)}px`);
        stick.style.setProperty('--at', `${(floorAt - unit * 6.24).toFixed(1)}px`);
      } else { stick.style.removeProperty('--s'); stick.style.removeProperty('--at'); }
      mark.size();
      arch.scale.setScalar(w <= 900 ? 0.87 : 0.94);
      // The photographers on the left stand where the words are on a small laptop, so they stay home
      crews[0].visible = w <= 900 || w >= 1340;
      u.calm.value = w <= 900 ? 0 : 1;
      far = Math.max(1, el.getBoundingClientRect().height - h);
      at = -1;
    },
    tick(dt, t) {
      clock += dt;
      u.time.value += dt;
      const top = el.getBoundingClientRect().top;
      const aim = clamp(-top / far);
      if (at < 0) { at = aim; speed = 0; }
      const steps = Math.max(1, Math.round(dt / 0.008));
      for (let i = 0; i < steps && dt > 0; i += 1) { const h = dt / steps; speed += ((aim - at) * 120 - speed * 22) * h; at += speed * h; }
      const p = clamp(at);
      if (!going && top < innerHeight * 0.45) going = true;
      if (going) out += dt;

      /* The carpet comes out of the dark toward you, and slows down as it runs out */
      const un = 1 - Math.pow(1 - clamp(out / 2.3), 2.2);
      const z = mix(-1.6, END, un);
      ruf.front.value = z;
      const left = 1 - un;
      const r = 0.12 + 0.62 * Math.sqrt(left);
      roll.visible = un < 0.995;
      roll.scale.set(1, r, r);
      roll.position.set(0, r, z);
      roll.rotation.x = z * 1.9;

      /* Curtain */
      const open = smooth(0.46, 0.97, p);
      const words = 1 - smooth(0.3, 0.5, p);
      halves.forEach((m) => { m.material.uniforms.open.value = open; m.material.uniforms.speed.value = clamp(speed * 2.2, -2, 2); m.visible = open < 0.9995 || true; });
      next1.material.uniforms.open.value = open;
      u.flood.value = smooth(0.7, 0.99, p);
      stick.style.setProperty('--words', words.toFixed(3));
      stick.style.setProperty('--gold', u.flood.value.toFixed(3));
      el.classList.toggle('is-out', words < 0.02);
      his.material.uniforms.power.value = 0.9 * (1 - 0.45 * u.flood.value);

      /* Lights ease over to the new jacket, with a little swell as they get there */
      const e = 1 - Math.exp(-dt * 4.2);
      for (const k of Object.keys(goal)) { if (goal[k].isColor) now[k].lerp(goal[k], e); else now[k] += (goal[k] - now[k]) * e; }
      hum *= Math.exp(-dt * 2.6);
      const swell = 1 + 0.35 * hum;
      u.key.value.copy(now.key).multiplyScalar(now.k * swell);
      u.back.value.copy(now.back).multiplyScalar(now.b * swell);
      u.haze.value.copy(now.haze).multiplyScalar(now.h);
      bulbUni.tint.value.copy(now.bulb);
      bulbUni.power.value = now.g * swell;
      nameMat.emissiveIntensity = 0.75 + 0.45 * now.g;
      nameMat.emissive.copy(now.bulb).lerp(new Color('#ffffff'), 0.35);
      beamUni.tint.value.copy(now.beam);
      beamUni.power.value = now.s * swell * (1 - u.flood.value);
      front.color.copy(now.key);
      front.intensity = 2.4 * now.k * swell;
      behind.color.copy(now.back);
      behind.intensity = 2.6 * now.b * swell;
      behind2.color.copy(now.back);
      behind2.intensity = 1.5 * now.b * swell;
      beams.forEach(({ m, lean, phase }) => { m.rotation.z = lean + Math.sin(t * 0.26 + phase) * 0.11; });

      /* Photographers */
      while (due.length && due[0][0] <= clock) {
        if (!room(clock)) break;
        const [, i] = due.shift();
        pops[i].t = 0;
        went.push(clock);
        // The rest keep their distance from this one
        due.forEach((d, n) => { d[0] = Math.max(d[0], clock + 0.4 * (n + 1)); });
      }
      let bright = 0;
      pops.forEach((f) => { f.t += dt; const a = f.t < 0.06 ? f.t / 0.06 : Math.exp(-(f.t - 0.06) * 6.5); f.m.visible = f.t < 0.9; f.m.material.uniforms.on.value = a * (1 - u.flood.value); bright = Math.max(bright, f.t < 0.9 ? a : 0); });
      u.flash.value = bright * 0.16;

      his.material.uniforms.up.value = mark.hold();
      const s = mark.stage;
      if (s) { const w = p > (waving ? 0.62 : 0.7); if (w !== waving) { if (waving !== null || w) s.pose(w ? 'wave' : 'proud'); waving = w; } }
      return true;
    },
    off() {
      document.removeEventListener('cf:look', look);
      host.removeEventListener('cue:clap', his2);
      for (const k of ['--words', '--gold', '--s', '--at', '--floor']) stick.style.removeProperty(k);
      el.classList.remove('is-out');
      mark.off();
      const before = el.getBoundingClientRect();
      requestAnimationFrame(() => { const lost = before.height - el.getBoundingClientRect().height; if (lost > 0 && before.top < 0) scrollBy({ top: -Math.min(lost, -before.top), behavior: 'instant' }); });
    },
    went, pops, unroll: (x) => { going = true; out = x; },
  };
}
