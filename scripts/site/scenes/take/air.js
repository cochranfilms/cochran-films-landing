/**
 * The air over the neighborhood: one set of numbers every surface in shot 5 is lit by.
 *
 * It starts as our drone photo, laid over the houses, trees and lawns from the very spot the drone hung in, so the first frame
 * is the photo. As the light goes, each surface keeps its own color, and the only lamps left are six movie screens.
 */
import { AddEquation, BufferAttribute, BufferGeometry, CanvasTexture, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, OneFactor, ShaderMaterial, Vector3 } from 'three';
import { dice } from '../mark.js';
import { HOUSES } from './town.js';

export function air() {
  const six = () => Array.from({ length: 6 }, () => new Vector3());
  return {
    uPhoto: { value: null }, uAim: { value: new Matrix4() }, uReal: { value: 1 }, uDusk: { value: 0 }, uDay: { value: new Vector3(1, 1, 1) }, uDrone: { value: new Vector3() },
    uAt: { value: six() }, uFace: { value: six() }, uGlow: { value: six() }, uDots: { value: 1 },
  };
}
const AIR = `
uniform sampler2D uPhoto; uniform mat4 uAim; uniform float uReal; uniform float uDusk; uniform vec3 uDay; uniform vec3 uDrone;
uniform vec3 uAt[6]; uniform vec3 uFace[6]; uniform vec3 uGlow[6];
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lin(vec3 c){ return mix(c / 12.92, pow((c + .055) / 1.055, vec3(2.4)), step(.04045, c)); }
/** The light of all six screens on one spot. Each is a big soft panel, so it falls off slowly up close and fast far away. */
vec3 shine(vec3 p, vec3 n, float wrap){
  vec3 L = vec3(0.);
  for (int i = 0; i < 6; i++) { vec3 d = uAt[i] - p; float r2 = dot(d, d); d *= inversesqrt(r2); L += uGlow[i] * max(0., dot(-d, uFace[i])) * max(0., (dot(d, n) + wrap) / (1. + wrap)) * 3645. / (3.1416 * r2 + 3645.); }
  return L;
}
/** Dusk: the sun has just gone, off to the left. */
vec3 sky(vec3 d){
  float up = max(0., d.y + .012); float sun = max(0., dot(normalize(vec2(d.x, d.z) + 1e-4), normalize(vec2(-.93, -.36))));
  vec3 low = mix(vec3(.045, .034, .036), vec3(.62, .235, .06), pow(sun, 5.)); vec3 mid = mix(vec3(.02, .02, .028), vec3(.105, .05, .042), pow(sun, 2.));
  vec3 night = mix(mix(low, mid, smoothstep(0., .085, up)), vec3(.0075, .0088, .0165), smoothstep(.05, .3, up));
  return mix(mix(vec3(.72, .78, .84), vec3(.3, .46, .7), smoothstep(0., .5, up)), night, smoothstep(0., .8, uDusk));
}`;
const VIEW = `
varying vec3 vW;
vec4 drone(vec3 w){ vec4 q = uAim * vec4(w, 1.); vec2 k = q.xy / q.w * .5 + .5; vec2 e = step(vec2(.002), k) * step(k, vec2(.998)); return vec4(k, e.x * e.y * step(0., q.w), 0.); }
/** Haze, a soft shoulder on the bright end, and on the first frames nothing but the photo. */
void done(vec3 c, vec3 raw, float has, float a){
  vec3 d = vW - cameraPosition; float r = length(d); d /= r; vec3 far = sky(vec3(d.x, max(0., d.y) * .5, d.z));
  c = mix(c, far, max(1. - exp(-pow(r * mix(.0001, .00034, uDusk), 1.7)), smoothstep(1500., 4000., r)));
  c = min(c, vec3(.55)) + (1. - exp(-max(c - .55, vec3(0.)) * 1.9)) * .45;
  gl_FragColor = vec4(mix(linearToOutputTexel(vec4(c, 1.)).rgb, raw, uReal * has) + (hash(gl_FragCoord.xy * .731) - .5) / 190., a);
}`;
export const paint = (u, vertexShader, fragmentShader, more = {}, set = {}) => new ShaderMaterial({ uniforms: { ...u, ...more }, vertexShader: `${AIR}\n${vertexShader}`, fragmentShader: `${AIR}${VIEW}\n${fragmentShader}`, toneMapped: false, ...set });

/* ——— The ground ——— */
export const lawn = (u, maps, box) => paint(u, 'varying vec3 vW; void main(){ vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', `
uniform sampler2D uClear; uniform sampler2D uFill; uniform sampler2D uG1; uniform sampler2D uG2; uniform vec4 uBox;
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
void main(){
  vec4 k = drone(vW); vec2 g = (vW.xz - uBox.xy) / uBox.zw; vec2 b = step(vec2(0.), g) * step(g, vec2(1.)); float in0 = b.x * b.y;
  vec3 raw = texture2D(uPhoto, k.xy).rgb; vec2 q = vec2(g.x, 1. - g.y);
  float far = smoothstep(.0, .06, min(min(g.x, 1. - g.x), min(g.y, 1. - g.y)));
  vec3 fill = mix(vec3(.055, .06, .032), lin(texture2D(uFill, q).rgb), in0 * far) * (1. + (n2(vW.xz * .22) - .5) * .4 + (n2(vW.xz * .9) - .5) * .45);
  float r = distance(vW, cameraPosition); float near = 1. - smoothstep(120., 420., r);
  float bare = k.z > 0. ? smoothstep(.35, .95, texture2D(uClear, k.xy).r) : 0.; vec2 rim = min(k.xy, 1. - k.xy); bare *= smoothstep(0., .07, min(rim.x, rim.y));
  vec3 c = mix(fill, lin(raw), bare * k.z);
  // Up close the photo runs out of detail, so the grass has its own
  float blade = n2(vW.xz * 2.7) * .6 + n2(vW.xz * 7.1) * .4; c *= 1. + (blade - .5) * .75 * near;
  vec3 g1 = texture2D(uG1, q).rgb, g2 = texture2D(uG2, q).rgb; g1 *= g1 * in0; g2 *= g2 * in0;
  vec3 L = uGlow[0] * g1.r + uGlow[1] * g1.g + uGlow[2] * g1.b + uGlow[3] * g2.r + uGlow[4] * g2.g + uGlow[5] * g2.b;
  done(c * (uDay + L * .62), raw, k.z, 1.);
}`, { uClear: { value: maps.clear }, uFill: { value: maps.fill }, uG1: { value: maps.a }, uG2: { value: maps.b }, uBox: { value: box } });

/* ——— Trees. A crown is a handful of leafy cards around a ball. Each card always faces the camera, and is lit like the ball. ——— */
export function leafy(size) {
  const c = document.createElement('canvas'); c.width = size; c.height = size; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d')); const next = dice(23); const s = size / 256;
  for (let i = 0; i < 900; i += 1) {
    const a = next() * 6.283; const r = next() ** 0.62 * 122 * (0.78 + 0.16 * Math.sin(a * 5) + 0.06 * Math.sin(a * 11)); const x = (128 + Math.cos(a) * r) * s; const y = (128 + Math.sin(a) * r) * s;
    const t = 78 + next() * 120 + (i / 900) * 57; g.fillStyle = `rgb(${t},${t},${t})`; g.save(); g.translate(x, y); g.rotate(next() * 6.283); g.beginPath(); g.ellipse(0, 0, (3.6 + next() * 5.4) * s, (2 + next() * 3) * s, 0, 0, 6.283); g.fill(); g.restore();
  }
  const t = new CanvasTexture(c); t.anisotropy = 2; return t;
}
function crown(n, big, trunk) {
  const seat = []; const card = []; const idx = [];
  for (let i = 0; i < n; i += 1) {
    const y = 1 - ((i + 0.5) / n) * 1.72; const r = Math.sqrt(Math.max(0, 1 - y * y)); const a = i * 2.39996;
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { seat.push(Math.cos(a) * r, y, Math.sin(a) * r); card.push(u, v, big, i * 1.7); });
    const o = i * 4; idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
  if (trunk) {
    const o = n * 4;
    for (let i = 0; i < 5; i += 1) { const a = (i / 5) * 6.283; [[0.085, -1.35], [0.05, 0.1]].forEach(([r, y]) => { seat.push(Math.cos(a) * r, y, Math.sin(a) * r); card.push(0, 0, 0, 0); }); }
    for (let i = 0; i < 5; i += 1) { const a = o + i * 2; const b = o + ((i + 1) % 5) * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  }
  return { seat, card, idx };
}
export function woods(trees, phone) {
  const close = trees.filter(([x, z]) => Math.hypot(x + 40, z + 60) < 400); const deep = trees.filter(([x, z]) => Math.hypot(x + 40, z + 60) >= 400);
  /** @type {[number[][], { seat: number[], card: number[], idx: number[] }][]} */
  const sorts = [[close, crown(phone ? 22 : 40, phone ? 0.52 : 0.42, true)], [deep, crown(phone ? 9 : 14, 0.72, false)]];
  return sorts.map(([list, c]) => {
    const g = new InstancedBufferGeometry(); g.instanceCount = list.length;
    g.setAttribute('position', new BufferAttribute(new Float32Array(c.seat), 3)); g.setAttribute('card', new BufferAttribute(new Float32Array(c.card), 4)); g.setIndex(c.idx);
    const tone = (v, s) => (((v >> s) & 255) / 255) ** 2.2;
    g.setAttribute('tree', new InstancedBufferAttribute(new Float32Array(list.flatMap(([x, z, r, k]) => [x, z, r, k])), 4));
    g.setAttribute('tone', new InstancedBufferAttribute(new Float32Array(list.flatMap((t) => [tone(t[4], 16), tone(t[4], 8), tone(t[4], 0)])), 3));
    return g;
  });
}
export const leaves = (u, map) => paint(u, `
attribute vec4 card; attribute vec4 tree; attribute vec3 tone; varying vec3 vW; varying vec2 vK; varying vec3 vTone; varying vec3 vL; varying float vLeaf; varying float vAO;
void main(){
  float r = tree.z, k = tree.w; float a = hash(tree.xy) * 6.283; float cs = cos(a), sn = sin(a);
  vec3 s = vec3(position.x * cs - position.z * sn, position.y, position.x * sn + position.z * cs);
  float slim = k > 1.62 ? 1.02 - .62 * smoothstep(-.7, 1., s.y) : 1.; float lump = .8 + .3 * hash(tree.xy + card.w);
  vec3 c = vec3(tree.x, r * k + r * .35, tree.y); bool leaf = card.z > 0.;
  vec3 w = c + (leaf ? s * vec3(r * slim, r * k, r * slim) * .8 * lump : s * vec3(r, (r * k + r * .35) / 1.35, r));
  vec3 n = normalize(s * vec3(1., 1. / k, 1.) + vec3(0., .22, 0.));
  if (leaf) { float t = card.w + a; vec2 q = vec2(card.x * cos(t) - card.y * sin(t), card.x * sin(t) + card.y * cos(t)); float z = card.z * r * mix(1., slim, .6); vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); w += (X * q.x + Y * q.y) * z; n = normalize(n + (X * q.x + Y * q.y) * .3); }
  vW = w; vK = card.xy * .5 + .5; vLeaf = leaf ? 1. : 0.; vAO = leaf ? mix(.3, 1., smoothstep(-.9, .75, s.y)) : .35;
  vTone = leaf ? tone * (.82 + .36 * hash(tree.yx + card.w * 3.)) : vec3(.09, .07, .05); vL = shine(w, n, .3) * mix(.55, 1., vAO);
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`, `
uniform sampler2D uLeaf; varying vec2 vK; varying vec3 vTone; varying vec3 vL; varying float vLeaf; varying float vAO;
void main(){
  vec4 t = texture2D(uLeaf, vK); float a = 1.; vec3 c = vTone;
  if (vLeaf > .5) { a = clamp((t.a - .42) / max(fwidth(t.a), .02) + .5, 0., 1.); if (a < .02) discard; c *= .45 + 1.05 * t.r; }
  vec4 k = drone(vW); vec3 raw = texture2D(uPhoto, k.xy).rgb;
  done(c * (uDay * mix(.5, 1.15, vAO) + vL * 1.5), raw, k.z, a);
}`, { uLeaf: { value: map } }, { alphaToCoverage: true });

/* ——— Houses: walls, a long roof, and the small front roof every one of them has ——— */
export function street() {
  const P = []; const N = []; const F = []; const I = [];
  const A = new Vector3(); const B = new Vector3(); let faces = 0;
  const face = (pts, kind, seed, feet) => {
    A.set(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1], pts[1][2] - pts[0][2]); B.set(pts[2][0] - pts[0][0], pts[2][1] - pts[0][1], pts[2][2] - pts[0][2]); const n = A.cross(B).normalize(); const o = P.length / 3; faces += 1;
    pts.forEach((p, i) => { P.push(...p); N.push(n.x, n.y, n.z); F.push(feet[i][0], feet[i][1], kind, seed * 32 + (faces % 32)); });
    for (let i = 1; i < pts.length - 1; i += 1) I.push(o, o + i, o + i + 1);
  };
  HOUSES.forEach(([ax, az, bx, bz, deep, wall, ridge], h) => {
    const long = Math.hypot(bx - ax, bz - az); const dx = (bx - ax) / long; const dz = (bz - az) / long; const at = (u, y, w) => [ax + dx * u + dz * w, y, az + dz * u - dx * w];
    const next = dice(h * 97 + 11); const mid = deep / 2; const o = 1.6; const drop = ((ridge - wall) / mid) * o;
    const side = (u0, w0, u1, w1, top) => { const l = Math.hypot(u1 - u0, w1 - w0); face([at(u0, 0, w0), at(u1, 0, w1), at(u1, top, w1), at(u0, top, w0)], 0, h, [[0, 0], [l, 0], [l, top], [0, top]]); };
    side(0, 0, long, 0, wall); side(long, 0, long, deep, wall); side(long, deep, 0, deep, wall); side(0, deep, 0, 0, wall);
    face([at(long, wall, 0), at(long, wall, deep), at(long, ridge, mid)], 0, h, [[0, wall], [deep, wall], [mid, ridge]]); face([at(0, wall, deep), at(0, wall, 0), at(0, ridge, mid)], 0, h, [[0, wall], [deep, wall], [mid, ridge]]);
    const slope = Math.hypot(mid + o, ridge - wall + drop);
    face([at(-o, wall - drop, -o), at(long + o, wall - drop, -o), at(long + o, ridge, mid), at(-o, ridge, mid)], 1, h, [[0, 0], [long, 0], [long, slope], [0, slope]]);
    face([at(long + o, wall - drop, deep + o), at(-o, wall - drop, deep + o), at(-o, ridge, mid), at(long + o, ridge, mid)], 1, h, [[0, 0], [long, 0], [long, slope], [0, slope]]);
    const w = long * (0.32 + next() * 0.1); const c = long * (next() > 0.5 ? 0.24 : 0.74); const f = -2.4; const peak = Math.min(ridge - 0.8, wall + w * 0.42); const d2 = ((peak - wall) / (w / 2)) * 1.2;
    side(c - w / 2, f, c + w / 2, f, wall); side(c + w / 2, f, c + w / 2, 0, wall); side(c - w / 2, 0, c - w / 2, f, wall);
    face([at(c - w / 2, wall, f), at(c + w / 2, wall, f), at(c, peak, f)], 0, h, [[0, wall], [w, wall], [w / 2, peak]]);
    face([at(c + w / 2 + 1.2, wall - d2, f - 1.4), at(c + w / 2 + 1.2, wall - d2, mid), at(c, peak, mid), at(c, peak, f - 1.4)], 1, h, [[0, 0], [mid, 0], [mid, 10], [0, 10]]);
    face([at(c - w / 2 - 1.2, wall - d2, mid), at(c - w / 2 - 1.2, wall - d2, f - 1.4), at(c, peak, f - 1.4), at(c, peak, mid)], 1, h, [[0, 0], [mid, 0], [mid, 10], [0, 10]]);
  });
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('feet', new BufferAttribute(new Float32Array(F), 4)); g.setIndex(I);
  return g;
}
export const homes = (u) => paint(u, 'attribute vec4 feet; varying vec3 vW; varying vec3 vN; varying vec4 vF; void main(){ vW = position; vN = normal; vF = feet; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', `
varying vec3 vN; varying vec4 vF;
void main(){
  vec3 n = normalize(vN); vec4 k = drone(vW); vec3 raw = texture2D(uPhoto, k.xy).rgb; float roof = step(.5, vF.z);
  float side = floor(vF.w + .5); float tone = hash(vec2(floor(side / 32.), 3.)); vec3 own = roof > .5 ? mix(vec3(.085, .088, .096), vec3(.14, .1, .088), step(.7, tone)) : mix(vec3(.42, .41, .385), vec3(.36, .33, .29), tone);
  float px = max(fwidth(vF.y), .02);
  own *= 1. - .16 * (1. - smoothstep(0., px * 1.5 + .06, fract(vF.y * (roof > .5 ? .7 : 1.6)) / 1.6)) * smoothstep(.7, .2, px);
  float seen = k.z * smoothstep(.16, .42, dot(n, normalize(uDrone - vW))); vec3 c = mix(own, lin(raw), seen * .92);
  vec3 glow = vec3(0.);
  if (roof < .5) { // windows, two floors of them, and somebody home in about a third
    vec2 q = vec2(vF.x / 9.2, (vF.y - .6) / 8.4); vec2 id = floor(q); vec2 f = fract(q); float px2 = max(fwidth(vF.x / 9.2), fwidth(vF.y / 8.4)); float soft = clamp(px2, .004, .16);
    vec2 e = smoothstep(vec2(.17, .24) + soft, vec2(.17, .24), abs(f - vec2(.5, .52))); float in1 = mix(e.x * e.y, .16, smoothstep(.12, .4, px2)) * step(vF.y, 16.6) * step(0., q.y);
    float home = step(.74, hash(id + side * .37)); float bar = mix(smoothstep(.0, .014, abs(f.x - .5)) * smoothstep(.0, .022, abs(f.y - .52)), 1., smoothstep(.015, .05, soft));
    c = mix(c, vec3(.035, .037, .042), in1 * (1. - seen * .75)); glow = vec3(1., .56, .22) * in1 * home * mix(.35, 1., bar) * smoothstep(.35, .85, uDusk) * (.45 + .4 * hash(id + 4.1));
  }
  float sun = mix(1., .55 + .5 * max(0., dot(n, normalize(vec3(-.6, .75, -.1)))), 1. - seen);
  done(c * (uDay * sun + shine(vW, n, .08) * 1.25) + glow, raw, k.z, 1.);
}`);

/* ——— Cars, parked facing the picture ——— */
export function car() {
  const P = []; const N = []; const G = []; const I = [];
  const hull = (rows, glass) => { // stacked rectangles: half width, front, back, height
    const put = (a, b, c, d, g) => { const A = new Vector3(...a); const n = new Vector3(...b).sub(A).cross(new Vector3(...c).sub(A)).normalize(); const o = P.length / 3; [a, b, c, d].forEach((p) => { P.push(...p); N.push(n.x, n.y, n.z); G.push(g); }); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const ring = ([w, f, b, y]) => [[-w, y, f], [w, y, f], [w, y, b], [-w, y, b]];
    for (let i = 0; i < rows.length - 1; i += 1) { const a = ring(rows[i]); const b = ring(rows[i + 1]); for (let j = 0; j < 4; j += 1) { const l = (j + 1) % 4; put(a[l], a[j], b[j], b[l], glass); } }
    const t = ring(rows[rows.length - 1]); put(t[3], t[2], t[1], t[0], 0);
  };
  hull([[2.7, -7.4, 7.2, 0.7], [3, -7.8, 7.6, 1.9], [2.8, -7.3, 7.3, 3.1]], 0); hull([[2.7, -3.6, 5.6, 3.1], [2.15, -1.5, 3.8, 4.75]], 1);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(N), 3)); g.setAttribute('glass', new BufferAttribute(new Float32Array(G), 1)); g.setIndex(I);
  return g;
}
export const cars = (u) => paint(u, `attribute float glass; attribute vec3 tone; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying float vG;
void main(){ vW = (instanceMatrix * vec4(position, 1.)).xyz; vN = mat3(instanceMatrix) * normal; vC = tone; vG = glass; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, `
varying vec3 vN; varying vec3 vC; varying float vG;
void main(){
  vec3 n = normalize(vN); vec4 k = drone(vW); vec3 raw = texture2D(uPhoto, k.xy).rgb; vec3 c = mix(vC, vec3(.02), vG); vec3 v = normalize(vW - cameraPosition); vec3 r = reflect(v, n); float f = .05 + .5 * pow(1. - max(0., dot(-v, n)), 4.);
  done(c * (uDay * (.6 + .5 * n.y) + shine(vW, n, .1) * 1.4) * smoothstep(-.5, 2.2, vW.y) + f * (sky(vec3(r.x, abs(r.y), r.z)) * .8 + shine(vW, r, 0.) * .9), raw, k.z, 1.);
}`);

/* ——— The screens ——— */
export const frame = (u) => paint(u, 'varying vec3 vW; varying vec3 vN; void main(){ vW = (instanceMatrix * vec4(position, 1.)).xyz; vN = mat3(instanceMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', `
varying vec3 vN; void main(){ vec4 k = drone(vW); vec3 n = normalize(vN); done(vec3(.03, .028, .026) * (uDay * (.7 + .4 * n.y) + shine(vW, n, .1)), texture2D(uPhoto, k.xy).rgb, k.z, 1.); }`);
export const cloth = (u, map) => paint(u, 'varying vec3 vW; varying vec2 vK; void main(){ vK = uv; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', `
uniform sampler2D uMap; uniform float uOn; uniform float uHas; varying vec2 vK;
void main(){ // by day the site is there already, washed out by the sun. Once it glows it is the picture, and nothing in the air touches its colors
  vec4 k = drone(vW); vec3 pic = uHas > .5 ? texture2D(uMap, vK).rgb : vec3(1., .93, .8); vec3 day = (uHas > .5 ? pow(pic, vec3(2.2)) * .66 + .13 : vec3(.74, .73, .7)) * uDay;
  vec2 e = min(vK, 1. - vK) * vec2(80., 45.56); float edge = smoothstep(0., .5, min(e.x, e.y));
  done(day * mix(.12, 1., edge), texture2D(uPhoto, k.xy).rgb, k.z, 1.); gl_FragColor.rgb = mix(gl_FragColor.rgb, pic * mix(.02, 1., edge), uOn);
}`, { uMap: { value: map }, uOn: { value: 0 }, uHas: { value: map ? 1 : 0 } });
/** Bright pictures light up the damp air around them. */
export const haze = (u, tint) => paint(u, 'varying vec3 vW; varying vec2 vK; void main(){ vK = uv * 2. - 1.; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', `
uniform vec3 uTint; uniform float uOn; varying vec2 vK;
void main(){ vec2 q = max(abs(vK) * 2.1 - 1., 0.); float d = length(q * vec2(1.25, 1.)); float a = exp(-d * 4.6) * (1. - smoothstep(.35, 1.05, d)); gl_FragColor = vec4(linearToOutputTexel(vec4(uTint * a * uOn, 1.)).rgb * smoothstep(0., .02, uOn) + (hash(gl_FragCoord.xy) - .5) / 255. * step(.002, a), 1.); }`,
{ uTint: { value: tint }, uOn: { value: 0 } }, { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
export const dome = (u) => paint(u, 'varying vec3 vW; void main(){ vW = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }', 'void main(){ gl_FragColor = vec4(linearToOutputTexel(vec4(sky(normalize(vW)), 1.)).rgb + (hash(gl_FragCoord.xy * .731) - .5) / 150., 1.); }', {}, { side: 1, depthWrite: false });
/** The searchlight's beam: thickest where you look along it, gone before it ends. */
export const beam = (u) => paint(u, 'varying vec3 vW; varying float vL; varying vec3 vN; void main(){ vL = uv.y; vN = normalize(mat3(modelMatrix) * normal); vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }', `
uniform float uOn; varying float vL; varying vec3 vN;
void main(){ float f = abs(dot(normalize(vN), normalize(cameraPosition - vW))); float a = pow(f, 1.6) * pow(vL, 2.2) * uOn; gl_FragColor = vec4(vec3(1., .74, .36) * a + (hash(gl_FragCoord.xy) - .5) / 255., 1.); }`,
{ uOn: { value: 0 } }, { transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor });
