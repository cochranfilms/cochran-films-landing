/**
 * How the house builds itself, and how it turns into a photo.
 *
 * Every point in the model knows when it goes up, so the whole build is one number, uS, and costs nothing to run backward.
 * And every surface can take a photo the way a wall takes a projector: from the exact spot the photo was shot, so when the
 * camera gets to that spot, the model and the photo are the same picture.
 */
import { BufferAttribute, BufferGeometry, Color, Matrix4, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking, Vector3 } from 'three';

const TONE = new Color();
const RISE = `attribute vec4 rise; attribute vec3 slide; uniform float uS; varying float vH;
float ez(float t){ t = clamp(t, 0., 1.); return t * t * (3. - 2. * t); }
vec3 up(vec3 p){
  float t = rise.y > 0. ? (uS - rise.x) / rise.y : 1.;
  #ifdef DROP
    float u = clamp(t, 0., 1.); float h = u < .66 ? 1. - (u / .66) * (u / .66) : .022 * 4. * ((u - .66) / .34) * (1. - (u - .66) / .34);
    p.y += h * 46.; vH = 99.; return t <= 0. ? vec3(0., -60., 0.) : p;
  #else
    vH = rise.w + ez(t) * slide.z;
    #ifdef LAID
      return t <= 0. ? vec3(0., -60., 0.) : p;
    #else
      if (rise.z > -90.) { p.xz += slide.xy * (1. - ez((vH - rise.z) / max(.01, rise.w + slide.z - rise.z))); if (vH <= rise.z) return vec3(p.x, rise.w - .4, p.z); }
      p.y = min(p.y, vH); return p;
    #endif
  #endif
}`;
const PHOTO = `uniform sampler2D uPhoto; uniform mat4 uAim; uniform vec3 uBoxA; uniform vec3 uBoxB; uniform float uOn; uniform float uReach; uniform float uDark; uniform vec2 uMid; varying vec3 vW;`;
const TAKE = `
float seen = 0.;
{
  vec4 q = uAim * vec4(vW, 1.); vec2 k = q.xy / q.w * .5 + .5;
  vec2 e = max(vec2(0.), abs(k - .5) - .5); float past = length(e * vec2(1.5, 1.)) + step(q.w, 0.) * 9.;
  gl_FragColor.rgb *= 1. - uDark * smoothstep(0., .13, past);
  if (uOn > 0. && past <= 0.) {
    vec3 a = step(uBoxA, vW) * step(vW, uBoxB);
    float on = uOn * max(a.x * a.y * a.z, uReach < 0. ? smoothstep(-uReach, -uReach * 1.6 + 6., distance(vW.xz, uMid)) : 1. - smoothstep(uReach * .72, uReach, distance(vW.xz, uMid)));
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(texture2D(uPhoto, k).rgb, 1.)).rgb, on); seen = on;
  }
}`;

/** The numbers every surface shares. */
export const shared = () => ({ uS: { value: 0 }, uPhoto: { value: null }, uAim: { value: new Matrix4() }, uBoxA: { value: new Vector3() }, uBoxB: { value: new Vector3() }, uOn: { value: 0 }, uReach: { value: 0.001 }, uDark: { value: 0 }, uMid: { value: { x: 0, y: 0 } } });

/**
 * A surface that rises and can take a photo.
 * how: '' grows from the ground, 'DROP' falls into place, 'LAID' goes up stone by stone, 'STILL' just stands there.
 */
export function skin(u, look, how = '', more = {}) {
  const land = more.land; // the ground outside: not there at all until the photo is
  const m = new MeshStandardMaterial({ roughness: 0.94, vertexColors: how !== 'STILL', ...look });
  if (how === 'DROP' || how === 'LAID') m.defines = { ...m.defines, [how]: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, land ? {} : more);
    const still = how === 'STILL';
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vL; varying vec2 vG;\n${still ? '' : RISE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${still ? '' : 'transformed = up(position);'}\nvL = position; vG = uv; vW = (modelMatrix * vec4(transformed, 1.)).xyz;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${PHOTO}\nvarying vec3 vL; varying vec2 vG; ${still ? '' : 'varying float vH;'}\n${more.uAO ? 'uniform sampler2D uAO; uniform vec4 uPage; uniform float uDeep;' : ''}${more.uLit ? 'uniform float uLit[24]; ' : ''}`)
      .replace('#include <map_fragment>', `${how === 'LAID' ? 'if (vL.y + (max(texture2D(bumpMap, vBumpMapUv).b, .58) - .76) * 7. > vH) discard;' : ''}\n#include <map_fragment>`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${more.uAO ? 'diffuseColor.rgb *= mix(1., texture2D(uAO, vec2((vL.x - uPage.x) / uPage.z, 1. - (vL.z - uPage.y) / uPage.w)).r, uDeep);' : ''}`)
      .replace('#include <emissivemap_fragment>', more.uLit ? 'totalEmissiveRadiance = vColor * uLit[int(vG.x + .5)] * (.55 + .45 * vG.y);' : '#include <emissivemap_fragment>')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>\n${TAKE}${land ? '\nif (seen < .004) discard;' : ''}`);
  };
  m.customProgramCacheKey = () => `take-${how}-${more.uAO ? 1 : 0}${more.uLit ? 1 : 0}${land ? 1 : 0}`;
  return m;
}
/** The same movement for the shadow it throws. */
export function shade(u, how = '') {
  const m = new MeshDepthMaterial({ depthPacking: RGBADepthPacking });
  if (how) m.defines = { ...m.defines, [how]: 1 };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${RISE}`).replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed = up(position);${how === 'LAID' ? ' transformed.y = min(transformed.y, max(vH, -2.)); if (vH < -1.9) transformed = vec3(0., -60., 0.);' : ''}`);
  };
  m.customProgramCacheKey = () => `take-shade-${how}`;
  return m;
}

/**
 * Builds one shape out of many, face by face, so a whole floor is one thing to draw.
 * `now` is what the next faces are made of: tone, and when and how they go up.
 */
export class Build {
  constructor() { this.p = []; this.n = []; this.u = []; this.c = []; this.r = []; this.s = []; this.i = []; this.set({}); }
  /** at: when it starts. dur: how long. base: -99, or the height it starts from. foot: the ground under it. tall: how far it has to go. */
  set({ tone = 0xf5f0e6, at = 0, dur = 0, base = -99, foot = -2, tall = 10.2, slide = [0, 0], uv = 1 }) { this.now = { tone: this.rgb(tone), at, dur, base, foot, tall, slide, uv }; return this; }
  rgb(t) { TONE.set(t); return [TONE.r, TONE.g, TONE.b]; }
  /** A flat face from its corners, counterclockwise as you look at it. @param {number[][]} P @param {{ tone?: number, uvs?: number[][] }} [how] */
  face(P, how = {}) {
    const { tone, uvs } = how; const { now } = this; const o = this.p.length / 3; const c = tone === undefined ? now.tone : this.rgb(tone);
    const [a, b] = P; let d = P[2];
    for (let i = 2; i < P.length; i += 1) { d = P[i]; const l = Math.abs((b[0] - a[0]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[0] - a[0])) + Math.abs((b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])) + Math.abs((b[2] - a[2]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[2] - a[2])); if (l > 1e-4) break; }
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const f = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; const l = Math.hypot(...m) || 1; m[0] /= l; m[1] /= l; m[2] /= l;
    // Texture runs along the face, in feet, so stone and siding are always the right size and always level
    const h = Math.hypot(m[0], m[2]); const s = h > 0.02 ? [m[2] / h, 0, -m[0] / h] : [1, 0, 0]; const t = [m[1] * s[2] - m[2] * s[1], m[2] * s[0] - m[0] * s[2], m[0] * s[1] - m[1] * s[0]];
    P.forEach((q, i) => {
      this.p.push(q[0], q[1], q[2]); this.n.push(m[0], m[1], m[2]); this.c.push(c[0], c[1], c[2]);
      if (uvs) this.u.push(uvs[i][0], uvs[i][1]); else this.u.push((q[0] * s[0] + q[2] * s[2]) / now.uv, (q[0] * t[0] + q[1] * t[1] + q[2] * t[2]) / now.uv);
      this.r.push(now.at, now.dur, now.base, now.foot); this.s.push(now.slide[0], now.slide[1], now.tall);
    });
    for (let i = 2; i < P.length; i += 1) this.i.push(o, o + i - 1, o + i);
    return this;
  }
  /** A box between two corners. top can be a function of where you are, for walls under a slope. 
   * @param {{ cap?: number, under?: boolean, faces?: string }} [how] */
  block(x0, y0, z0, x1, y1, z1, how = {}) {
    const { cap, under = false, faces = 'nswet' } = how;
    const top = typeof y1 === 'function' ? y1 : () => y1;
    const a = [x0, top(x0, z0), z0]; const b = [x1, top(x1, z0), z0]; const c = [x1, top(x1, z1), z1]; const d = [x0, top(x0, z1), z1];
    if (faces.includes('t')) this.face([d, c, b, a], { tone: cap });
    if (faces.includes('s')) this.face([[x0, y0, z1], [x1, y0, z1], c, d]);
    if (faces.includes('n')) this.face([[x1, y0, z0], [x0, y0, z0], a, b]);
    if (faces.includes('e')) this.face([[x1, y0, z1], [x1, y0, z0], b, c]);
    if (faces.includes('w')) this.face([[x0, y0, z0], [x0, y0, z1], d, a]);
    if (under) this.face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]]);
    return this;
  }
  /** Triangles made somewhere else, already in place. */
  tris(P, N, U) {
    const { now } = this; const o = this.p.length / 3;
    for (let i = 0; i < P.length; i += 3) { this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[0], N[1], N[2]); this.c.push(...now.tone); this.u.push(U[(i / 3) * 2], U[(i / 3) * 2 + 1]); this.r.push(now.at, now.dur, now.base, now.foot); this.s.push(now.slide[0], now.slide[1], now.tall); this.i.push(o + i / 3); }
    return this;
  }
  done() {
    const g = new BufferGeometry(); const add = (k, a, n) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
    add('position', this.p, 3); add('normal', this.n, 3); add('uv', this.u, 2); add('color', this.c, 3); add('rise', this.r, 4); add('slide', this.s, 3);
    g.setIndex(this.p.length / 3 > 65535 ? new BufferAttribute(new Uint32Array(this.i), 1) : new BufferAttribute(new Uint16Array(this.i), 1));
    return g;
  }
}
