/** The room for shot 3: a round studio in dark plaster with eight tall doorways. Its light comes from the softbox and from whatever stands in the doorways. */
import { BoxGeometry, BufferGeometry, CircleGeometry, Float32BufferAttribute, PlaneGeometry, ShaderMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { LIGHT } from './relief.js';

export const R = 3.6; // from the middle of the room to a doorway
export const DOOR = [1.5, 2.25]; // wide, tall
export const THICK = 0.32; // of the wall
const HIGH = 4.2;

const ROOM = `uniform vec3 uGlow[8]; uniform float uLit[8]; uniform vec3 uLamp; uniform float uPop;
/** Light from one doorway, on a spot in front of it. A tall soft window: strong close by, wide further off. */
vec3 window(int i, vec3 p, vec3 n){
  float a = float(i) * .7853982; vec2 o = vec2(sin(a), -cos(a)) * ${R.toFixed(2)}; vec2 into = -normalize(o); vec3 sum = vec3(0.); float k = 0.;
  for (int j = 0; j < 3; j++) { vec3 q = vec3(o.x, .45 + float(j) * .7, o.y) - p; float r2 = dot(q, q); vec3 l = q / sqrt(r2 + 1e-4); k += max(0., dot(n, l)) * max(0., dot(-l.xz, into)) / (.35 + r2); }
  return uGlow[i] * uLit[i] * k * .42;
}`;

/** The wall, its eight doorways and their frames, all in one. door: which doorway a point belongs to. part: 0 wall, 1 inside of the doorway, 2 frame. */
export function walls() {
  const at = []; const nor = []; const door = []; const part = []; const [W, H] = [DOOR[0] / 2, DOOR[1]]; const far = Math.hypot(R, W); const start = Math.atan2(W, R); const edge = Math.PI / 8;
  for (let i = 0; i < 8; i += 1) {
    const t = -(i / 8) * Math.PI * 2; const c = Math.cos(t); const s = Math.sin(t); const turn = ([x, y, z]) => [x * c + z * s, y, -x * s + z * c];
    const quad = (a, b, d, e, n, k) => { [a, b, d, a, d, e].forEach((v) => at.push(...turn(v))); for (let q = 0; q < 6; q += 1) { nor.push(...turn(Array.isArray(n[0]) ? n[[0, 1, 1, 0, 1, 0][q]] : n)); door.push(i); part.push(k); } };
    [-1, 1].forEach((side) => { const steps = 6; for (let j = 0; j < steps; j += 1) { // the curve of the room, between two doors
      const a = side * (start + ((edge - start) * j) / steps); const b = side * (start + ((edge - start) * (j + 1)) / steps); const p = [Math.sin(a) * far, -Math.cos(a) * far]; const q = [Math.sin(b) * far, -Math.cos(b) * far]; const na = [-Math.sin(a), 0, Math.cos(a)]; const nb = [-Math.sin(b), 0, Math.cos(b)];
      if (side > 0) quad([p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], HIGH, q[1]], [p[0], HIGH, p[1]], [na, nb], 0); else quad([q[0], 0, q[1]], [p[0], 0, p[1]], [p[0], HIGH, p[1]], [q[0], HIGH, q[1]], [nb, na], 0);
    } });
    const B = -R - THICK; quad([-W, H, -R], [W, H, -R], [W, HIGH, -R], [-W, HIGH, -R], [0, 0, 1], 0); // over the door
    quad([-W, 0, -R], [-W, 0, B], [-W, H, B], [-W, H, -R], [1, 0, 0], 1); quad([W, 0, B], [W, 0, -R], [W, H, -R], [W, H, B], [-1, 0, 0], 1); quad([-W, H, B], [W, H, B], [W, H, -R], [-W, H, -R], [0, -1, 0], 1);
    const f = 0.075; const d = 0.035; [[f, H + f, -W - f / 2, (H + f) / 2], [f, H + f, W + f / 2, (H + f) / 2], [W * 2 + f * 2, f, 0, H + f / 2]].forEach(([w, h, x, y]) => {
      const g = new BoxGeometry(w, h, d).translate(x, y, -R + d / 2).toNonIndexed(); const p = g.attributes.position; const n = g.attributes.normal; for (let q = 0; q < p.count; q += 1) { at.push(...turn([p.getX(q), p.getY(q), p.getZ(q)])); nor.push(...turn([n.getX(q), n.getY(q), n.getZ(q)])); door.push(i); part.push(2); }
    });
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(at, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('door', new Float32BufferAttribute(door, 1)); g.setAttribute('part', new Float32BufferAttribute(part, 1)); return g;
}
/** @param {any} u */
export const plaster = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'attribute float door; attribute float part; varying vec3 vP; varying vec3 vN; varying float vDoor; varying float vPart; void main(){ vP = position; vN = normal; vDoor = door; vPart = part; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vP; varying vec3 vN; varying float vDoor; varying float vPart; ${LIGHT}
${ROOM}
float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  vec3 n = normalize(vN); int me = int(vDoor + .5); vec3 light = vec3(0.); vec2 w = vec2(atan(vP.x, -vP.z) * ${R.toFixed(2)}, vP.y);
  float trowel = n2(w * vec2(2.2, 3.1)) * .55 + n2(w * vec2(7., 11.) + 3.) * .3 + n2(w * 31.) * .15; vec3 stone = vec3(.19, .17, .145) * (.78 + .44 * trowel);
  if (vPart > .5 && vPart < 1.5) { float deep = clamp((length(vP.xz) - ${R.toFixed(2)}) / ${THICK.toFixed(2)}, 0., 1.); light += uGlow[me] * uLit[me] * (.5 + 1.9 * deep * deep) * (.72 + .28 * smoothstep(0., .8, vP.y)); stone *= 1.35; }
  else { // the doors across the room, a little
    for (int k = 2; k < 7; k++) light += window((me + k) % 8, vP, n) * .6;
    if (vPart > 1.5) { stone *= 1.7; light += uGlow[me] * uLit[me] * .035; }
  }
  vec3 l = uLamp - vP; float r2 = dot(l, l); l /= sqrt(r2); light += vec3(1., .94, .85) * uPop * (.25 + .75 * max(0., dot(n, l))) * max(0., dot(n, l) + .15) / (.8 + r2) * 3.4; light += vec3(.05, .047, .043);
  float up = 1. - smoothstep(2.3, 4.1, vP.y); float low = .55 + .45 * smoothstep(0., .22, vP.y);
  gl_FragColor = vec4(out1(stone * light * up * low + vec3(.0014, .0012, .001)), 1.);
}` });
/** The floor: poured concrete, polished. */
export const floor = () => new CircleGeometry((R + THICK) / Math.cos(Math.PI / 8), 8, Math.PI / 8).rotateX(-Math.PI / 2); // it stops at the back of each doorway: past that is the photo's own floor
export const poured = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 vP; ${LIGHT}
${ROOM}
float n2(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){ vec3 light = vec3(.05, .047, .043); for (int i = 0; i < 8; i++) light += window(i, vP, vec3(0., 1., 0.)) * 1.5; vec3 l = uLamp - vP; float r2 = dot(l, l); light += vec3(1., .94, .85) * uPop * 1.1 / (1. + r2);
  for (int i = 0; i < 8; i++) { float a = float(i) * .7853982; float d = dot(vP.xz, vec2(sin(a), -cos(a))) - ${R.toFixed(2)}; float s = abs(dot(vP.xz, vec2(cos(a), sin(a)))); if (d > -.02 && s < ${(DOOR[0] / 2).toFixed(3)}) light = uGlow[i] * uLit[i] * (3.2 + 3.4 * d / ${THICK.toFixed(2)}); } // the sill, right under what stands there
  vec3 stone = vec3(.078, .072, .064) * (.8 + .4 * (n2(vP.xz * 1.7) * .7 + n2(vP.xz * 9.) * .3)); gl_FragColor = vec4(out1(stone * light + vec3(.0014, .0012, .001)), 1.); }` });

/** The softbox: eight ribs, black outside, white inside. It faces down its own -z. */
export function softbox() {
  const N = 8; const black = [0.02, 0.019, 0.018]; const parts = []; const put = (g, c, glow = 0) => { const q = g.index ? g.toNonIndexed() : g; const n = q.attributes.position.count; q.deleteAttribute('uv'); q.setAttribute('color', new Float32BufferAttribute(new Float32Array(n * 4).map((_, i) => (i % 4 === 3 ? glow : c[i % 4])), 4)); parts.push(q); };
  const at = []; const ring = (k, r, z) => { const a = ((k + 0.5) / N) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; };
  for (let k = 0; k < N; k += 1) { const [a, b, c, d] = [ring(k, 0.36, 0), ring(k + 1, 0.36, 0), ring(k + 1, 0.07, 0.26), ring(k, 0.07, 0.26)]; at.push(...a, ...b, ...c, ...a, ...c, ...d); const e = ring(k, 0.36, 0.0); const f = ring(k + 1, 0.36, 0.0); at.push(...e.slice(0, 2), 0, ...f.slice(0, 2), 0, ...f.slice(0, 2), -0.05, ...e.slice(0, 2), 0, ...f.slice(0, 2), -0.05, ...e.slice(0, 2), -0.05); }
  const shell = new BufferGeometry(); shell.setAttribute('position', new Float32BufferAttribute(at, 3)); shell.computeVertexNormals(); put(shell, black);
  put(new BoxGeometry(0.13, 0.13, 0.2).translate(0, 0, 0.35), [0.03, 0.029, 0.028]); put(new BoxGeometry(0.02, 1.9, 0.02).translate(0, 1.0, 0.33), [0.05, 0.048, 0.045]);
  const face = new CircleGeometry(0.352, 8, Math.PI / 8).rotateY(Math.PI).translate(0, 0, -0.012); put(face, [1, 0.96, 0.9], 1);
  return mergeGeometries(parts);
}
export const cloth = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, side: 2, vertexShader: 'attribute vec4 color; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vP; void main(){ vC = color; vP = position.xy; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform float uPop; varying vec4 vC; varying vec3 vN; varying vec3 vW; varying vec2 vP; ${LIGHT}
void main(){ vec3 n = normalize(vN); vec3 v = normalize(cameraPosition - vW); if (dot(n, v) < 0.) n = -n; float rim = pow(1. - max(0., dot(n, v)), 3.); vec3 c = vC.rgb * (.5 + .7 * max(0., n.y) + 2.2 * rim) + vC.rgb * uPop * .5; if (vC.a > .5) c = vec3(1., .95, .87) * (.42 + 1.2 * uPop) * mix(1.15, .5, smoothstep(.02, .36, length(vP))); gl_FragColor = vec4(out1(c), 1.); }` });
export const flare = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, transparent: true, depthTest: false, depthWrite: false, blending: 2, vertexShader: 'varying vec2 vP; void main(){ vP = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uPop; varying vec2 vP; ${LIGHT} void main(){ float r = length(vP); float a = (.32 * exp(-r * 6.) + .1 * exp(-r * 2.6)) * smoothstep(1., .5, r) * (.1 + uPop); gl_FragColor = vec4(vec3(1., .93, .82) * a + (hash(gl_FragCoord.xy) - .5) / 300., 1.); }` });
export const plane = () => new PlaneGeometry(3.4, 3.4);
