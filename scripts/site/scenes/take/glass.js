/**
 * What the film in shot 2 is made of.
 *
 * The block is one box and one shader. Every pixel of it follows a line into the film: through the glass in front of the blade,
 * where only what moved is left hanging, to the frame the blade is touching, or to the solid film behind it, whose sides are
 * the real edges of all 1,050 frames.
 */
import { Data3DTexture, LinearFilter, RGBAFormat, ShaderMaterial, UnsignedByteType } from 'three';

export const SIZE = [1.6, 0.9, 2.6]; // wide, high, and how long 35 seconds is
const COMMON = `
const vec3 HALF = vec3(.8, .45, 1.3);
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lin(vec3 c){ return c * c * (c * .305 + .695); }
vec3 out1(vec3 c){ c = min(c, vec3(.6)) + (1. - exp(-max(c - .6, vec3(0.)) * 2.)) * .4; return linearToOutputTexel(vec4(c, 1.)).rgb + (hash(gl_FragCoord.xy * .731) - .5) / 200.; }`;

/** The small frames of the film, stacked into one solid picture. Built a row at a time so nothing on the page waits for it. */
export async function stack(slices, shape, small, breath) {
  const N = 144; const GRID = 12; const w = small ? 128 : 192; const h = small ? 72 : 108; const deep = small ? 96 : N;
  const data = new Uint8Array(w * h * deep * 4); const mean = [];
  const c = document.createElement('canvas'); c.width = w * GRID; c.height = h; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true }));
  const cell = slices.width / GRID; const tall = slices.height / GRID;
  for (let row = 0; row < GRID; row += 1) {
    const read = (img) => { g.drawImage(img, 0, row * tall, cell * GRID, tall, 0, 0, w * GRID, h); return g.getImageData(0, 0, w * GRID, h).data; };
    const a = read(slices).slice(); const b = read(shape);
    for (let k = 0; k < GRID; k += 1) {
      const i = row * GRID + k; const m = [0, 0, 0]; const into = small ? (i % 3 === 2 ? -1 : Math.floor(i / 3) * 2 + (i % 3)) : i;
      for (let y = 0; y < h; y += 1) {
        let s = (y * w * GRID + k * w) * 4; let d = (Math.max(0, into) * h + (h - 1 - y)) * w * 4;
        for (let x = 0; x < w; x += 1, s += 4, d += 4) { m[0] += a[s] * a[s]; m[1] += a[s + 1] * a[s + 1]; m[2] += a[s + 2] * a[s + 2]; if (into >= 0) { data[d] = a[s]; data[d + 1] = a[s + 1]; data[d + 2] = a[s + 2]; data[d + 3] = b[s]; } }
      }
      mean.push(m.map((v) => v / (w * h * 65025)));
    }
    await breath();
  }
  const t = new Data3DTexture(data, w, h, deep); t.format = RGBAFormat; t.type = UnsignedByteType; t.minFilter = LinearFilter; t.magFilter = LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true;
  return { map: t, mean };
}

/** @param {any} u shared numbers @param {{ steps: number, flip?: boolean }} how flip: the reflection in the table */
export const film = (u, { steps, flip = false }) => new ShaderMaterial({
  uniforms: u, transparent: true, toneMapped: false, depthWrite: !flip, side: flip ? 1 : 0, defines: { STEPS: steps, ...(flip ? { FLIP: '' } : {}) },
  vertexShader: `varying vec3 vP; varying vec3 vN; varying vec3 vE; varying vec3 vW; uniform vec3 uEye;
void main(){ vP = position; vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vE = uEye; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `precision highp sampler3D;
uniform sampler3D uFilm; uniform sampler2D uL; uniform sampler2D uR; uniform sampler2D uT; uniform sampler2D uB; uniform sampler2D uSharp;
uniform float uAt; uniform float uKeen; uniform vec3 uGlow; uniform float uUp; uniform float uTable;
varying vec3 vP; varying vec3 vN; varying vec3 vE; varying vec3 vW;
${COMMON}
float when(float z){ return .5 - z / 2.6; }
/** That edge of every frame, side by side. */
vec3 skin(vec3 p, vec3 n){
  float t = when(p.z); vec3 c;
  if (abs(n.x) > .5) { vec2 k = vec2(t, p.y / .9 + .5); c = n.x > 0. ? texture2D(uR, k).rgb : texture2D(uL, k).rgb; }
  else if (abs(n.y) > .5) { vec2 k = vec2(t, .5 - p.x / 1.6); c = n.y > 0. ? texture2D(uT, k).rgb : texture2D(uB, k).rgb; }
  else c = texture(uFilm, vec3(p.xy / HALF.xy * .5 + .5, t)).rgb;
  return lin(c);
}
vec3 shot(vec2 q){ vec2 k = q / HALF.xy * .5 + .5; return lin(mix(texture(uFilm, vec3(k, uAt)).rgb, texture2D(uSharp, k).rgb, uKeen)); }
void main(){
  vec3 n = normalize(vN); vec3 rd = normalize(vP - vE); vec3 ro = vP; float z0 = 1.3 - uAt * 2.6;
  vec2 e2 = abs(n.x) > .5 ? HALF.yz - abs(vP.yz) : abs(n.y) > .5 ? HALF.xz - abs(vP.xz) : HALF.xy - abs(vP.xy); float px = max(fwidth(vP.x) + fwidth(vP.y) + fwidth(vP.z), .0015);
  float rim = 1. - smoothstep(px * .4, px * 1.4 + .003, min(e2.x, e2.y)); float fres = pow(1. - max(0., dot(-rd, n)), 4.);
  vec3 col = vec3(0.); float a = 0.;
  // Every frame is one thin slice. Close up, the slices show
  float cut = abs(fract(when(vP.z) * 144.) - .5) * 2.; float fine = fwidth(when(vP.z) * 144.); float line = abs(n.z) > .5 ? 0. : smoothstep(.82, 1., cut) * (1. - smoothstep(.05, .2, fine));
  if (vP.z <= z0 + .0005 || uUp < .001) { // solid film
    float d = max(0., z0 - vP.z); float lit = .25 + .95 * exp(-d * 2.1) + .13 * max(0., n.y);
    col = skin(vP, n) * lit * (1. - .5 * line) + uGlow * (.035 * exp(-d * 3.) + .05 * rim * exp(-d * 1.6)) + vec3(.05, .046, .04) * rim + vec3(.05) * fres; a = 1.;
  } else {
    // The glass does not bend anything: a word seen through its corner would split in two
    vec3 inv = 1. / (abs(rd) + 1e-5); vec3 to = (HALF - sign(rd) * ro) * inv; float tz = rd.z < 0. ? (z0 - ro.z) / rd.z : to.z; float t1 = min(min(to.x, to.y), tz); bool face = rd.z < 0. && tz <= min(to.x, to.y);
    float st = max(t1, .0001) / float(STEPS); float t = st * hash(gl_FragCoord.xy + uAt * 17.);
    // Through the glass: only what moved, and what stood apart, is still there. It is lit by the blade it just went through
    for (int i = 0; i < STEPS; i++) {
      vec3 p = ro + rd * t; vec4 s = texture(uFilm, vec3(p.xy / HALF.xy * .5 + .5, when(p.z))); float d = p.z - z0;
      float den = smoothstep(.17, .7, s.a) * mix(.55, 1., exp(-d * .9)); float o = 1. - exp(-den * st * 6.5); vec3 c = lin(s.rgb) * (.75 + 1.7 * exp(-d * 1.9)) + uGlow * .02 * exp(-d * 5.);
      col += (1. - a) * o * c; a += (1. - a) * o; t += st; if (a > .97) break;
    }
    vec3 q = ro + rd * t1;
    if (face) { vec3 c = shot(q.xy) * 1.06; vec2 b = HALF.xy - abs(q.xy); c += uGlow * .5 * exp(-min(b.x, b.y) * 46.); col += (1. - a) * c; a = 1.; }
    else { vec3 m = abs(q) / HALF; vec3 wn = m.x > m.y && m.x > m.z ? vec3(sign(q.x), 0., 0.) : m.y > m.z ? vec3(0., sign(q.y), 0.) : vec3(0., 0., sign(q.z)); float o = abs(wn.z) > .5 ? .03 : .2 * exp(-(q.z - z0) * .7); col += (1. - a) * o * skin(q, wn) * 1.3; a += (1. - a) * o; }
    // The outside of the glass
    float o = abs(n.z) > .5 ? .0 : .13 * exp(-(vP.z - z0) * .6); vec3 s = skin(vP, n) * 1.1; col = mix(col, s, o * (1. - .5 * line)); a = max(a, o);
    float shine = rim * .3 + fres * .26 + .012; col += vec3(1., .95, .86) * shine * (.35 + .9 * exp(-(vP.z - z0) * 2.4)); a = min(1., a + shine);
  }
  #ifdef FLIP
  float dist = max(0., uTable - vW.y); float keep = .5 * exp(-dist * 2.9) * step(length(mix(cameraPosition, vW, (cameraPosition.y - uTable) / (cameraPosition.y - vW.y)).xz), 1.875); col *= keep; a *= keep;
  #endif
  // Built up from nothing, front to back, on the way in
  gl_FragColor = vec4(out1(col / max(a, 1e-3)), a);
}`,
});

/** The table: black lacquer, lit by whatever the blade is showing. */
export const lacquer = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, depthWrite: false,
  vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform vec3 uGlow; uniform vec3 uFrame; uniform vec2 uA; uniform vec2 uB1; uniform vec2 uN; uniform float uOn; varying vec3 vW; varying vec3 vN;
${COMMON}
void main(){
  vec2 p = vW.xz; vec2 ab = uB1 - uA; float k = clamp(dot(p - uA, ab) / dot(ab, ab), 0., 1.); vec2 d = p - (uA + ab * k); float r = length(d); float front = smoothstep(-.25, .6, dot(d, uN));
  vec3 v = normalize(vW - cameraPosition); float up = step(.5, vN.y); float f = .04 + .5 * pow(1. - abs(v.y), 4.);
  vec3 c = vec3(.011, .0105, .0095) + (uGlow * .2 / (1. + r * r * 26.) + uFrame * .85 * front / (1. + r * r * 5.)) * vec3(.5, .46, .4) * uOn; c += f * vec3(.018, .016, .013);
  float R = length(p); float lip = smoothstep(1.875, 1.89, R); c *= up; c += (1. - up) * (vec3(.02, .018, .015) + uGlow * .02 * uOn) + up * lip * (vec3(.09, .078, .058) + uGlow * .1 * uOn * front);
  gl_FragColor = vec4(out1(c), 1.);
}` });

/** The blade: a thin frame of light, and a breath of it across the middle. */
export const blade = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, transparent: true,
  vertexShader: 'attribute float core; varying float vC; varying vec3 vW; void main(){ vC = core; vW = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uOn; varying float vC; varying vec3 vW; void main(){ if (vW.y < -.471 && length(mix(cameraPosition, vW, (cameraPosition.y + .47) / (cameraPosition.y - vW.y)).xz) > 1.875) discard; gl_FragColor = vec4(mix(vec3(1., .82, .5), vec3(1., .965, .88), vC), uOn); }` });
export const glow = (u) => new ShaderMaterial({ uniforms: u, toneMapped: false, transparent: true, depthWrite: false, side: 2, blending: 2,
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform float uOn; uniform vec2 uRim; varying vec2 vP; ${COMMON}
void main(){ vec2 q = abs(vP) - uRim; float d = abs(length(max(q, 0.)) + min(max(q.x, q.y), 0.)); float a = .17 * exp(-d * 13.) + .055 * exp(-d * 4.2); vec2 in1 = step(abs(vP), vec2(.802, .452)); a *= 1. - in1.x * in1.y * .85; a *= 1. - smoothstep(.18, .42, max(q.x, q.y)); gl_FragColor = vec4(vec3(1., .78, .46), a * uOn + (hash(gl_FragCoord.xy) - .5) / 300.); }` });

/** The six films that are still shut: a block of film with its first picture on the front, lit by the blade like everything else. */
export const sealed = (u, map, real) => new ShaderMaterial({ uniforms: { ...u, uMap: { value: map }, uWarm: { value: 0 }, uSide: { value: real?.right || null }, uTop: { value: real?.top || null }, uHas: { value: real ? 1 : 0 } }, toneMapped: false,
  vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vM; varying vec3 vW; void main(){ vP = position; vM = normal; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragmentShader: `uniform sampler2D uMap; uniform sampler2D uSide; uniform sampler2D uTop; uniform float uHas; uniform float uWarm; uniform vec3 uGlow; uniform vec3 uFrame; uniform vec3 uSpot; uniform float uOn; varying vec3 vP; varying vec3 vN; varying vec3 vM; varying vec3 vW;
${COMMON}
void main(){
  vec3 n = normalize(vN); vec3 v = normalize(vW - cameraPosition); vec2 k = vP.xy / vec2(1., .5625) + .5; vec3 c;
  if (abs(vM.z) > .5) c = lin(texture2D(uMap, vec2(vM.z > 0. ? k.x : 1. - k.x, k.y)).rgb);
  else { float t = .5 - vP.z / .5; // no clip of it here yet: its own edge, pulled back through time
    if (abs(vM.x) > .5) c = uHas > .5 ? texture2D(uSide, vec2(t, k.y)).rgb : texture2D(uMap, vec2(vM.x > 0. ? .985 - t * .05 : .015 + t * .05, k.y)).rgb; else c = uHas > .5 ? texture2D(uTop, vec2(t, 1. - k.x)).rgb : texture2D(uMap, vec2(k.x, vM.y > 0. ? .985 - t * .08 : .015 + t * .08)).rgb;
    float cut = abs(fract(t * 46.) - .5) * 2.; c = lin(c) * .8 * (1. - .55 * smoothstep(.55, 1., cut) * (1. - smoothstep(.2, .7, fwidth(t * 46.)))); }
  vec3 L = uSpot - vW; float r = length(L); L /= r; float d = max(0., dot(n, L)) * .75 + .25;
  vec3 light = vec3(.2, .19, .175) + (uGlow * .9 + uFrame * 1.6) * d * uOn / (1. + r * r * .34) + uWarm * .62; vec3 e = vec3(.5, .28125, .25) - abs(vP); float px = max(fwidth(vP.x) + fwidth(vP.y), .002);
  float m = abs(vM.z) > .5 ? min(e.x, e.y) : abs(vM.x) > .5 ? min(e.y, e.z) : min(e.x, e.z); float rim = 1. - smoothstep(px * .3, px * 1.3 + .004, m); float f = pow(1. - max(0., dot(-v, n)), 4.);
  gl_FragColor = vec4(out1(c * light + rim * (vec3(.1, .092, .078) + uGlow * .3 * d * uOn / (1. + r * r * .5) + uWarm * vec3(.6, .42, .1)) + f * vec3(.05, .046, .04)), 1.);
}` });
