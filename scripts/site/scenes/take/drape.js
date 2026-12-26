/** Gold satin that hangs, gathers and swings. The curtain of the Mayor's ball, and the one at the premiere. */
import { Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';
import { LIGHT } from './relief.js';

/**
 * One panel. The cloth keeps its length: pull it wide and the folds flatten, gather it and they get deep.
 * @param {number} folds @param {{ phone?: boolean, seed?: number, film?: any }} [o] film: a screen that lights it (uFilm, uBox, uOn)
 */
export function drape(folds, { phone = false, seed = 0, film } = {}) {
  const u = {
    uX: { value: new Vector2(-1, 1) }, // its two edges, in meters
    uY: { value: new Vector2(0, 3) }, // the hem and the rail
    uDeep: { value: 0.12 }, uSwing: { value: 0 }, uFolds: { value: folds }, uSeed: { value: seed }, uLit: { value: 1 }, uLow: { value: 0 },
    uPool: { value: new Vector3(0, 1.5, 9) }, // where the lamp lands on it, and how wide
  };
  const FOLD = `uniform vec2 uX, uY; uniform float uDeep, uSwing, uFolds, uSeed;
float phase(float s){ return s * uFolds * 6.28318 + 1.5 * sin(s * 13.1 + uSeed) + .9 * sin(s * 37.7 + uSeed * 2.3); }
float dphase(float s){ return uFolds * 6.28318 + 19.65 * cos(s * 13.1 + uSeed) + 33.93 * cos(s * 37.7 + uSeed * 2.3); }
float wave(float p){ return sin(p) + .32 * sin(p * 2. + 1.1); }
float dwave(float p){ return cos(p) + .64 * cos(p * 2. + 1.1); }`;
  const mat = new ShaderMaterial({ uniforms: film ? { ...u, ...film } : u, defines: film ? { FILM: '' } : {}, toneMapped: false, side: 2,
    vertexShader: `${FOLD} varying vec2 vS; varying vec3 vP;
void main(){ float s = position.x + .5; float t = position.y + .5; float p = phase(s); float a = uDeep * mix(1., .55, pow(t, 5.)); vec3 q = vec3(mix(uX.x, uX.y, s) + cos(p) * a * .45 + uSwing * (1. - t) * (1. - t), mix(uY.x, uY.y, t) + (t < .5 ? sin(p) * a * .12 : 0.), a * wave(p)); vS = vec2(s, t); vP = q; gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.); }`,
    fragmentShader: `${FOLD} uniform float uLit, uLow; uniform vec3 uPool;\n#ifdef FILM\nuniform sampler2D uFilm; uniform vec4 uBox; uniform float uOn;\n#endif\n varying vec2 vS; varying vec3 vP; ${LIGHT}
float n1(vec2 p){ vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }
void main(){
  float s = vS.x; float p = phase(s); float a = uDeep * mix(1., .55, pow(vS.y, 5.)); float dp = dphase(s); float dx = (uX.y - uX.x) - sin(p) * dp * a * .45; float dz = a * dwave(p) * dp;
  vec3 n = normalize(vec3(-dz * sign(uX.y - uX.x), 0., max(abs(dx), abs(uX.y - uX.x) * .22)));
  float crease = n1(vec2(s * uFolds * 9., vP.y * 1.1 + uSeed)) - .5; n = normalize(n + vec3(crease * .32, (n1(vec2(s * uFolds * 3., vP.y * 2.6)) - .5) * .22, 0.));
  float deep = smoothstep(-1.25, .75, wave(p)); // down in a fold there is less light
  vec3 key = normalize(vec3(-.55, .42, .74)); vec3 fill = normalize(vec3(.7, -.1, .6)); vec3 v = vec3(0., 0., 1.);
  float d = max(0., dot(n, key)) * .92 + max(0., dot(n, fill)) * .2 + .07; float sheen = pow(max(0., dot(n, normalize(key + v))), 26.) * .5 + pow(max(0., dot(n, normalize(fill + v))), 40.) * .12;
  float pool = exp(-dot(vP.xy - uPool.xy, vP.xy - uPool.xy) / (uPool.z * uPool.z)); float low = uLow * smoothstep(uY.x + 1.8, uY.x, vP.y) * (.35 + .65 * max(0., n.z));
  
  #ifdef FILM
  vec3 gold = mix(vec3(.62, .24, .025), vec3(.78, .38, .055), d);
  #else
  vec3 gold = mix(vec3(.6, .28, .055), vec3(.72, .42, .14), d); // the drapes in the photo of the ball
  #endif
  vec3 c = gold * d * mix(.2, 1., deep) + vec3(1., .8, .48) * sheen * deep; c = c * uLit * (.1 + .9 * pool) + gold * low * deep * .8;
  #ifdef FILM
  // The film's own light, from the side the screen is on
  vec3 glow = lin(textureLod(uFilm, vec2(.5), 12.).rgb) * uOn; vec2 to = uBox.xy - vP.xy; float far = length(max(abs(to) - uBox.zw, vec2(0.))); vec3 side = normalize(vec3(sign(to.x), .15 * sign(to.y), -.35)); float face = max(0., dot(n, side)) * .8 + .2 * max(0., n.z); c += vec3(.74, .33, .05) * glow * face * deep * 5.5 / (.35 + far * far * 1.6);
  #endif
  c *= .55 + .45 * smoothstep(0., .03, vS.y); gl_FragColor = vec4(out1(c), 1.);
}` });
  const m = new Mesh(new PlaneGeometry(1, 1, folds * (phone ? 8 : 14), 8), mat); m.frustumCulled = false; return Object.assign(m, { u });
}
