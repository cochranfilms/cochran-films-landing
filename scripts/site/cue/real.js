/**
 * What Flare is made of: he is a real toy. One soft-touch rubber skin with a fine grain molded into it, in black, white,
 * amber and gold, glass eyes, and a real fur wind cover on the mic.
 *
 * This is the live version. scripts/site/cinema/render.py makes the film version from the same model with the same list of
 * materials, and docs/FLARE-CHARACTER-STANDARDS.md says what both have to look like. Change one, look at the other.
 *
 * It has to run on a phone, so everything here is one surface program that looks up its texture once:
 *   - every piece carries what it is made of (surf) and how its texture is laid on (duv), so pieces still weld together
 *   - shade where he touches himself (chin on collar, arm on jacket) is worked out per corner, not per pixel
 *   - his hands are cast as one skin: where two fingers meet there is a soft crease, worked out per corner too
 *   - his eyes are one ball each, painted by the program, with the iris set back behind clear glass
 */
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CircleGeometry, Color, DataArrayTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three';

/* ——— Textures: one small stack of tiles, made here so there is nothing to download ——— */
const S = 256;
/** The order of the stack. */
const TILE = { grain: 0, worn: 1, soft: 2, iris: 3, fur: 4 };
const COUNT = 5;

/** A steady run of random numbers, so he is the same Flare on every visit. */
function dice(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** Soft noise that repeats without a seam. n: how many bumps across. */
function noise(n, m, seed) {
  const r = dice(seed);
  const g = Float32Array.from({ length: n * m }, r);
  const out = new Float32Array(S * S);
  const ease = (t) => t * t * (3 - 2 * t);
  const xs = Array.from({ length: S }, (_, x) => { const u = (x / S) * n; const i = Math.floor(u); return [i % n, (i + 1) % n, ease(u - i)]; });
  for (let y = 0; y < S; y += 1) {
    const v = (y / S) * m;
    const j = Math.floor(v);
    const a = (j % m) * n;
    const b = ((j + 1) % m) * n;
    const f = ease(v - j);
    for (let x = 0; x < S; x += 1) {
      const [i0, i1, k] = xs[x];
      const top = g[a + i0] + (g[a + i1] - g[a + i0]) * k;
      const low = g[b + i0] + (g[b + i1] - g[b + i0]) * k;
      out[y * S + x] = top + (low - top) * f;
    }
  }
  return out;
}
const layers = (n, m, seed, k = [0.55, 0.3, 0.15]) => {
  const out = new Float32Array(S * S);
  k.forEach((w, i) => { const a = noise(Math.min(S, n << i), Math.min(S, m << i), seed + i * 13); for (let p = 0; p < out.length; p += 1) out[p] += a[p] * w; });
  return out;
};
const TAU = Math.PI * 2;
/** Short ridges that wander into each other, the way they do on the grip of a good camera. */
function ridges(n, seed) {
  const a = noise(n, n, seed);
  const b = noise(n * 2 + 5, n * 2 + 5, seed + 5);
  const ridge = (v) => Math.max(0, 1 - Math.abs(v - 0.5) * 5.2);
  return a.map((v, i) => ridge(v) * 0.62 + ridge(b[i]) * 0.38);
}

/** Each tile: h how high, c how light (1 is the plain color), r how rough (0 is the plain roughness). */
const PAINT = [
  // The grain of soft-touch rubber. Color sits a little deeper down in it, and hands have worn some places smoother.
  () => { const g = ridges(25, 3); const low = layers(6, 6, 7); const rub = layers(4, 4, 47); return (p) => [g[p] * 0.8 + low[p] * 1.1, 0.93 + g[p] * 0.09 + (low[p] - 0.5) * 0.08, (rub[p] - 0.5) * 0.4 - g[p] * 0.08]; },
  // The same on his shoes, with the marks of a floor
  () => { const g = ridges(25, 23); const scuff = layers(7, 16, 29, [0.4, 0.3, 0.3]); return (p) => { const s = Math.max(0, scuff[p] - 0.6) * 4; return [g[p] * 0.8 + scuff[p] * 0.5, 0.94 + g[p] * 0.08 - Math.min(0.14, s * 0.2), (scuff[p] - 0.5) * 0.4]; }; },
  // Small smooth things: almost nothing, until the light slides over it
  () => { const n = noise(110, 110, 43); const rub = layers(5, 5, 47); return (p) => [n[p] * 0.4, 0.975 + (rub[p] - 0.5) * 0.1 + (n[p] - 0.5) * 0.03, (rub[p] - 0.5) * 0.35]; },
  // Iris: around is x, from the pupil out is y
  () => { const a = noise(64, 3, 67); const b = noise(180, 5, 71); return (p) => [0, 0.40 + a[p] * 0.75 + b[p] * 0.45, 0]; },
  // Fur, seen from above: how tall each hair is, in locks
  () => { const hair = noise(118, 118, 83); const lock = layers(13, 13, 89, [0.7, 0.3, 0]); return (p) => { const h = Math.max(0, Math.min(1, (hair[p] - 0.22) * 1.5)); return [0, 2 * Math.min(1, h * (0.42 + lock[p] * 0.95)), 0]; }; },
];
/** How deep each tile is worn. */
const DEPTH = [0.62, 0.55, 0.35, 0, 0];

/** Lets the page have the thread back: scrolling and taps go first. */
const breathe = () => new Promise((go) => { const c = new MessageChannel(); c.port1.onmessage = go; c.port2.postMessage(0); });

let stack = null;
/** The texture, straight away, and a promise for when it has been painted. It is painted in small slices so the page never waits for it. */
export function tiles() {
  if (stack) return stack;
  const data = new Uint8Array(S * S * 4 * COUNT);
  const texture = new DataArrayTexture(data, S, S, COUNT);
  Object.assign(texture, { format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: 4 });
  const paint = async () => {
    const h = new Float32Array(S * S);
    const byte = (v) => Math.max(0, Math.min(255, v));
    for (let l = 0; l < COUNT; l += 1) {
      await breathe();
      const at = PAINT[l]();
      const base = l * S * S * 4;
      for (let y = 0, p = 0; y < S; y += 1) {
        if (y % 64 === 0) await breathe();
        for (let x = 0; x < S; x += 1, p += 1) {
          const v = at(p);
          h[p] = v[0];
          data[base + p * 4 + 2] = byte(v[1] * 127.5);
          data[base + p * 4 + 3] = byte((v[2] + 0.5) * 255);
        }
      }
      await breathe();
      const k = DEPTH[l] * 60;
      for (let y = 0, p = 0; y < S; y += 1) {
        for (let x = 0; x < S; x += 1, p += 1) {
          data[base + p * 4] = byte(127.5 - (h[y * S + ((x + 1) & 255)] - h[y * S + ((x + 255) & 255)]) * k);
          data[base + p * 4 + 1] = byte(127.5 - (h[((y + 1) & 255) * S + x] - h[((y + 255) & 255) * S + x]) * k);
        }
      }
    }
    texture.needsUpdate = true;
  };
  stack = { texture, made: paint() };
  return stack;
}

/* ——— Shared by every surface ——— */
/** The big soft shapes he is made of: head, chest, hands, shoes. Whatever is near one gets less of the room's light. */
const NEAR = 7;
export const shared = {
  uTiles: { value: null },
  uNear: { value: Array.from({ length: NEAR }, () => new Vector4(0, -99, 0, 0.01)) },
};

const NEAR_GLSL = `
uniform vec4 uNear[${NEAR}];
float shade(vec3 p, vec3 n) {
  float o = 1.;
  for (int i = 0; i < ${NEAR}; i++) {
    vec3 d = uNear[i].xyz - p;
    float l = length(d) + 1e-4;
    float h = max(l / uNear[i].w, 1.);
    o *= 1. - .92 * max(dot(n, d) / l * .8 + .2, 0.) / (h * h);
  }
  return o;
}`;

/** How many round pieces a hand is made of besides the palm. */
export const DIGITS = 8;
/**
 * A hand is a palm and eight round pieces that turn on their own. Each corner is moved out to one skin drawn over all of
 * them, so there is a soft crease where two meet, however he holds his hand. Only what is made of his skin takes part
 * (its light creeps the furthest: surf.w); the pads lie on top.
 */
const PAW_FIELD = `
uniform mat4 uIn, uOut; uniform vec4 uA[${DIGITS}]; uniform vec3 uB[${DIGITS}]; uniform vec3 uPalm; uniform vec3 uPalmAt; varying vec3 vHand;
/** How far p is from the skin of the hand. g: which way is out. fold: how deep in a crease between two parts it is. */
float hand(vec3 p, out vec3 g, out float fold) {
  vec3 q = p - uPalmAt;
  float k0 = length(q / uPalm), k1 = length(q / (uPalm * uPalm));
  float d = k0 * (k0 - 1.) / max(k1, 1e-4);
  g = normalize(q / (uPalm * uPalm) + 1e-6);
  fold = 0.;
  for (int i = 0; i < ${DIGITS}; i++) {
    vec3 a = p - uA[i].xyz, b = uB[i] - uA[i].xyz;
    vec3 o = a - b * clamp(dot(a, b) / dot(b, b), 0., 1.);
    float l = length(o) + 1e-5, e = l - uA[i].w;
    const float K = .055;
    float h = clamp(.5 + .5 * (d - e) / K, 0., 1.);
    d = mix(d, e, h) - K * h * (1. - h);
    fold = max(fold, 4. * h * (1. - h) * (.5 - .5 * dot(g, o / l)));
    g = mix(g, o / l, h);
  }
  return d;
}`;
const PAW_GLSL = `${PAW_FIELD}
void fuse(inout vec3 view, inout vec3 n) {
  vec3 p = (uIn * vec4(view, 1.)).xyz, g;
  float under = 0., fold;
  for (int turn = 0; turn < 3; turn++) {
    float d = hand(p, g, fold);
    // What is deep inside is never seen
    if (d < -.12) { vHand = p; return; }
    // What was inside another piece stays just under the skin, so one layer is seen and not two
    if (turn == 0) under = clamp((-d - .015) * 2., 0., .06);
    p -= g * d / max(dot(g, g), .2) * .95;
  }
  view = (uOut * vec4(p - normalize(g) * under, 1.)).xyz;
  n = normalize(mat3(uOut) * g);
  vHand = p;
}`;
/** The grain is laid over the whole hand at once, from the front, the side and the top, so it runs on across every crease. */
const PAW_GRAIN = `
${PAW_FIELD}
vec3 pawTilt, pawOut; float pawFold;
vec4 pawTile(vec2 own) {
  pawTilt = vec3(0.); pawFold = 0.;
  if (vSurf.w < .4) return texture(uTiles, vec3(own, vSurf.x));
  // Which way it faces is worked out at every point and not only at the corners, so no joint between two parts shows
  hand(vHand, pawOut, pawFold);
  pawOut = normalize(pawOut);
  vec3 w = abs(pawOut); w = max(w - .35, 0.); w /= w.x + w.y + w.z;
  vec3 p = vHand / .62;
  vec4 a = texture(uTiles, vec3(p.xy, vSurf.x)), b = texture(uTiles, vec3(p.zy, vSurf.x)), c = texture(uTiles, vec3(p.xz, vSurf.x));
  vec2 ga = a.xy * 2. - 1., gb = b.xy * 2. - 1., gc = c.xy * 2. - 1.;
  pawTilt = normalize(uOut[0].xyz) * (ga.x * w.z + gc.x * w.y) + normalize(uOut[1].xyz) * (ga.y * w.z + gb.y * w.x) + normalize(uOut[2].xyz) * (gb.x * w.x + gc.y * w.y);
  return a * w.z + b * w.x + c * w.y;
}`;
export function pawUniforms() {
  return { uIn: { value: new Matrix4() }, uOut: { value: new Matrix4() }, uA: { value: Array.from({ length: DIGITS }, () => new Vector4()) }, uB: { value: Array.from({ length: DIGITS }, () => new Vector3()) }, uPalm: { value: new Vector3() }, uPalmAt: { value: new Vector3() } };
}

/**
 * One surface program for everything but his eyes and the fur on the mic.
 * color: for the pieces that change color as one (the jacket). The rest carry their own.
 */
export function surface(color = '#ffffff', extra = {}, paw = null) {
  const m = new MeshStandardMaterial({ color, vertexColors: true, roughness: 1, metalness: 0, ...extra });
  m.userData.real = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, paw || {});
    if (paw) s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${PAW_GLSL}`).replace('#include <project_vertex>', '#include <project_vertex>\n#define FLARE_PAW\nif (surf.w > .4) { fuse(mvPosition.xyz, transformedNormal); gl_Position = projectionMatrix * mvPosition; }');
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 surf; attribute vec2 duv; varying vec4 vSurf; varying vec2 vDuv; varying float vShade;${NEAR_GLSL}`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSurf = surf; vDuv = duv; vShade = shade(mvPosition.xyz, normalize(transformedNormal));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray;\nuniform sampler2DArray uTiles; varying vec4 vSurf; varying vec2 vDuv; varying float vShade;' + (paw ? PAW_GRAIN : ''))
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 tile = ${paw ? 'pawTile(vDuv)' : 'texture(uTiles, vec3(vDuv, vSurf.x))'};
        float soft = max(vSurf.w, 0.);
        float gets = 1. + min(vSurf.w, 0.);
        diffuseColor.rgb *= tile.b * 2.;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.y + (tile.a - .5) * .5, .07, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
      .replace('#include <normal_fragment_maps>', `
        ${paw ? 'if (vSurf.w > .4) normal = normalize(normalize(mat3(uOut) * pawOut) + pawTilt); else' : ''}
        {
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          vec2 dux = dFdx(vDuv), duy = dFdy(vDuv);
          vec3 px = cross(dpy, normal), py = cross(normal, dpx);
          vec3 T = px * dux.x + py * duy.x, B = px * dux.y + py * duy.y;
          float d = max(dot(T, T), dot(B, B));
          vec2 g = tile.xy * 2. - 1.;
          normal = normalize(normal + (d == 0. ? vec3(0.) : (T * g.x + B * g.y) * inversesqrt(d)));
        }`)
      .replace('#include <aomap_fragment>', `
        {
          // Room light that can't reach in, and what the color next to it sends back instead of black
          vec3 a = diffuseColor.rgb * (1. - vSurf.z);
          float dim = vShade${paw ? ' * (1. - .6 * pawFold)' : ''};
          vec3 q = vec3(dim);
          vec3 ao = max(q, ((q * (2.04 * a - .33) - 4.8 * a + .64) * q + 2.76 * a + .69) * q);
          reflectedLight.indirectDiffuse *= ao;
          reflectedLight.indirectSpecular *= dim * dim;
          reflectedLight.directDiffuse *= mix(vec3(1.), ao, .4) * gets;
          reflectedLight.directSpecular *= gets;
          reflectedLight.indirectSpecular *= gets;
          float nv = saturate(dot(normal, geometryViewDir));
          #if NUM_DIR_LIGHTS > 0
            // Soft things don't go black where the light ends. It creeps round, a little warmer.
            float w = dot(normal, directionalLights[0].direction);
            float creep = (smoothstep(-.6, .8, w) - saturate(w)) * soft * .75;
            reflectedLight.directDiffuse += max(creep, 0.) * directionalLights[0].color * a * RECIPROCAL_PI * vec3(1., .80, .62) * ao;
          #endif
          // Velvet and cloth: the hairs at the edge catch the light behind them
          float edge = pow(1. - nv, 3.) * soft;
          reflectedLight.indirectDiffuse *= 1. + edge * 2.6;
          reflectedLight.directDiffuse *= 1. + edge * .7;
          // Soft-touch: a thin haze of light over all of it, never a shine
          reflectedLight.directSpecular *= 1. - soft * .5;
          reflectedLight.indirectSpecular *= 1.7 + edge * 3.;
        }`);
  };
  m.customProgramCacheKey = () => (paw ? 'flare-paw' : 'flare-surface');
  return m;
}

/**
 * What each thing he is made of is like.
 * tile, across: how much of him one tile covers, rough, metal, soft: how much the light creeps round it and catches its edge.
 * A soft below zero is for what is inside his mouth: that much of the lamps' light never gets in there.
 * wrap: the texture follows the piece's own wrap (threads, ribs). Without it, it is laid on from the front, top and side.
 */
/** @returns {any} */
const stuff = (tile, color, across, rough, metal = 0, soft = 0, wrap = false) => ({ tile: TILE[tile], color: new Color(color), across, rough, metal, soft, wrap });
/** @type {Record<string, any>} */
export const STUFF = {
  fur: stuff('grain', '#ea9a0b', 0.85, 0.62, 0, 0.42),
  brow: stuff('grain', '#363233', 0.7, 0.64, 0, 0.2),
  muzzle: stuff('soft', '#f3e7d2', 1.2, 0.9, 0, 0.6),
  petal: stuff('grain', '#d87000', 0.95, 0.64, 0, 0.3),
  pad: stuff('grain', '#dc7a06', 0.7, 0.62, 0, 0.3),
  suede: stuff('worn', '#d97602', 0.8, 0.66, 0, 0.25),
  white: stuff('worn', '#efe6d8', 0.8, 0.64, 0, 0.3),
  rubber: stuff('worn', '#e8ddcb', 0.7, 0.66, 0, 0.2),
  sole: stuff('worn', '#322e2f', 0.6, 0.7, 0, 0.1),
  sock: stuff('grain', '#efe6d8', 0.6, 0.68, 0, 0.3),
  jacket: stuff('grain', '#f2f2f2', 0.85, 0.68, 0, 0.36, true),
  trim: stuff('grain', '#ffffff', 0.6, 0.66, 0, 0.2),
  pants: stuff('grain', '#343031', 0.8, 0.68, 0, 0.2, true),
  dark: stuff('grain', '#312d2e', 0.7, 0.6, 0, 0.12),
  line: stuff('soft', '#1f1410', 0.8, 0.5, 0, 0.1),
  nose: stuff('grain', '#1e1b1c', 0.5, 0.42, 0, 0),
  lace: stuff('grain', '#322e2f', 0.45, 0.72, 0, 0.15),
  cable: stuff('grain', '#ee9a0a', 0.6, 0.62, 0, 0.35, true),
  gold: stuff('soft', '#f3a200', 0.8, 0.5, 0, 0.2),
  mark: stuff('soft', '#f4a505', 1.2, 0.5, 0, 0.2),
  zip: stuff('soft', '#f2a305', 0.8, 0.46, 0, 0.15),
  blade: stuff('grain', '#3a3637', 0.85, 0.6, 0, 0.16),
  barrel: stuff('grain', '#343031', 0.75, 0.58, 0, 0.16),
  mouth: stuff('soft', '#4a130c', 0.7, 0.6, 0, -0.88),
  tongue: stuff('grain', '#d9553f', 0.5, 0.45, 0, -0.4),
  tooth: stuff('soft', '#fff6e6', 1.2, 0.3, 0, -0.15),
};
for (const [name, s] of Object.entries(STUFF)) s.name = name;

/** at: where a blade sits at rest. Its foot is bent back and trimmed there, so it goes in under the ring instead of poking out over his face. */
export function trimmed(geo, at) {
  const back = at.clone().invert();
  const Q = geo.attributes.position;
  for (let i = 0; i < Q.count; i += 1) {
    pa.fromBufferAttribute(Q, i).applyMatrix4(at);
    const r = Math.hypot(pa.x, pa.y);
    if (r > 1.24) continue;
    if (r < 1.03) { pa.x *= 1.03 / r; pa.y *= 1.03 / r; }
    pa.z -= 0.12 * Math.min(1, (1.24 - r) / 0.13);
    pa.applyMatrix4(back);
    Q.setXYZ(i, pa.x, pa.y, pa.z);
  }
  return geo;
}
/** The blades are dished a little, so light slides across them. */
export function bladed(geo) {
  const P = geo.attributes.position;
  const N = geo.attributes.normal;
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = N.getZ(i);
    if (z > 0.9) { nn.set(N.getX(i) + x * 0.26, N.getY(i) + (y - 0.6) * 0.2, z).normalize(); N.setXYZ(i, nn.x, nn.y, nn.z); }
  }
  return geo;
}

/** Sunglasses bow outward, so the room slides across them as he turns. */
export function bowed(geo) {
  const P = geo.attributes.position;
  const N = geo.attributes.normal;
  for (let i = 0; i < P.count; i += 1) {
    if (N.getZ(i) < 0.9) continue;
    nn.set(P.getX(i) * 1.5, P.getY(i) * 1.5, 1).normalize();
    N.setXYZ(i, nn.x, nn.y, nn.z);
  }
  return geo;
}

const e1 = new Vector3();
const e2 = new Vector3();
const nn = new Vector3();
const pa = new Vector3();
const pb = new Vector3();
const pc = new Vector3();

/** How long one step of a piece's own wrap is on its surface, so a thread is the same size on a cuff and on a sleeve. */
function reach(geo) {
  const P = geo.attributes.position;
  const U = geo.attributes.uv;
  const I = geo.index;
  let u = 0;
  let v = 0;
  let w = 0;
  const n = I ? I.count : P.count;
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = I ? [I.getX(i), I.getX(i + 1), I.getX(i + 2)] : [i, i + 1, i + 2];
    pa.fromBufferAttribute(P, a);
    e1.fromBufferAttribute(P, b).sub(pa);
    e2.fromBufferAttribute(P, c).sub(pa);
    const x1 = U.getX(b) - U.getX(a);
    const y1 = U.getY(b) - U.getY(a);
    const x2 = U.getX(c) - U.getX(a);
    const y2 = U.getY(c) - U.getY(a);
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-9) continue;
    const k = nn.crossVectors(e1, e2).length();
    pb.copy(e1).multiplyScalar(y2).addScaledVector(e2, -y1);
    pc.copy(e2).multiplyScalar(x1).addScaledVector(e1, -x2);
    u += (pb.length() / Math.abs(det)) * k;
    v += (pc.length() / Math.abs(det)) * k;
    w += k;
  }
  return w ? [u / w, v / w] : [1, 1];
}

/** Writes what a piece is made of onto it. wrap: its size around and along, for skins that are shaped later. */
export function dress(geo, s, wrap) {
  const n = geo.attributes.position.count;
  const surf = new Float32Array(n * 4);
  const duv = new Float32Array(n * 2);
  const col = new Float32Array(n * 3);
  const U = geo.attributes.uv;
  const P = geo.attributes.position;
  const [ku, kv] = s.wrap || wrap ? (wrap || reach(geo)) : [1, 1];
  // Ribs and teeth go round in whole numbers, so the end meets the start.
  const ru = s.wrap ? Math.max(1, Math.round((ku / s.across) * 8)) / 8 : 1;
  for (let i = 0; i < n; i += 1) {
    surf[i * 4] = s.tile; surf[i * 4 + 1] = s.rough; surf[i * 4 + 2] = s.metal; surf[i * 4 + 3] = s.soft;
    col[i * 3] = s.color.r; col[i * 3 + 1] = s.color.g; col[i * 3 + 2] = s.color.b;
    if (s.wrap || wrap) { duv[i * 2] = U.getX(i) * ru; duv[i * 2 + 1] = (U.getY(i) * kv) / s.across; } else { duv[i * 2] = P.getX(i) / s.across; duv[i * 2 + 1] = P.getY(i) / s.across; }
  }
  geo.setAttribute('surf', new BufferAttribute(surf, 4));
  geo.setAttribute('duv', new BufferAttribute(duv, 2));
  geo.setAttribute('color', new BufferAttribute(col, 3));
  return geo;
}

/** The three ways a texture can be laid on: from the front, from the side, from the top. */
const SIDES = [[0, 1], [2, 1], [0, 2]];

/**
 * weld.js's join, for real pieces: the same one shape out of many, each keeping what it is made of.
 * parts: { geo, matrix, stuff }
 */
export function join(parts) {
  // The most corners there could be. A corner is only split where its texture changes side.
  let most = 0;
  let corners = 0;
  for (const { geo } of parts) { const n = geo.attributes.position.count; const c = geo.index ? geo.index.count : n; most += Math.min(n * 3, c); corners += c; }
  const pos = new Float32Array(most * 3);
  const nor = new Float32Array(most * 3);
  const duv = new Float32Array(most * 2);
  const surf = new Float32Array(most * 4);
  const col = new Float32Array(most * 3);
  const idx = new Uint32Array(corners);
  const n3 = new Matrix3();
  let at = 0;
  let w = 0;
  for (const { geo, matrix, stuff: s } of parts) {
    const P = geo.attributes.position;
    const Q = geo.attributes.normal;
    const U = geo.attributes.uv;
    const I = geo.index ? geo.index.array : null;
    n3.getNormalMatrix(matrix);
    const flip = matrix.determinant() < 0;
    const p = new Float32Array(P.count * 3);
    const q = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i += 1) {
      pa.fromBufferAttribute(P, i).applyMatrix4(matrix).toArray(p, i * 3);
      pa.fromBufferAttribute(Q, i).applyMatrix3(n3).normalize().toArray(q, i * 3);
    }
    const byWrap = s.wrap && U;
    let ku = 1;
    let kv = 1;
    if (byWrap) { const g = { attributes: { position: new BufferAttribute(p, 3), uv: U }, index: geo.index }; [ku, kv] = reach(g); ku = Math.max(1, Math.round((ku / s.across) * 8)) / 8; kv /= s.across; }
    const { r, g: green, b: blue } = s.color;
    const made = new Int32Array(P.count * 3).fill(-1);
    const total = I ? I.length : P.count;
    for (let i = 0; i < total; i += 3) {
      const a = I ? I[i] : i;
      const b = I ? I[i + (flip ? 2 : 1)] : i + (flip ? 2 : 1);
      const c = I ? I[i + (flip ? 1 : 2)] : i + (flip ? 1 : 2);
      let side = 0;
      if (!byWrap) {
        const x = Math.abs(q[a * 3] + q[b * 3] + q[c * 3]);
        const y = Math.abs(q[a * 3 + 1] + q[b * 3 + 1] + q[c * 3 + 1]);
        const z = Math.abs(q[a * 3 + 2] + q[b * 3 + 2] + q[c * 3 + 2]);
        side = z >= x && z >= y ? 0 : x >= y ? 1 : 2;
      }
      for (let k = 0; k < 3; k += 1) {
        const v = k === 0 ? a : k === 1 ? b : c;
        const key = v * 3 + side;
        if (made[key] < 0) {
          const o = v * 3;
          const t = at * 3;
          pos[t] = p[o]; pos[t + 1] = p[o + 1]; pos[t + 2] = p[o + 2];
          nor[t] = q[o]; nor[t + 1] = q[o + 1]; nor[t + 2] = q[o + 2];
          if (byWrap) { const u = U.getX(v) * ku; const l = U.getY(v) * kv; duv[at * 2] = s.turned ? l : u; duv[at * 2 + 1] = s.turned ? u : l; } else { duv[at * 2] = p[o + SIDES[side][0]] / s.across; duv[at * 2 + 1] = p[o + SIDES[side][1]] / s.across; }
          surf[at * 4] = s.tile; surf[at * 4 + 1] = s.rough; surf[at * 4 + 2] = s.metal; surf[at * 4 + 3] = s.soft;
          // No real thing is one flat color all over.
          const vary = 1 + 0.045 * Math.sin(p[o] * 4.1 + p[o + 1] * 2.3) * Math.sin(p[o + 1] * 3.7 - p[o + 2] * 2.9);
          col[t] = r * vary; col[t + 1] = green * vary; col[t + 2] = blue * vary;
          made[key] = at;
          at += 1;
        }
        idx[w] = made[key];
        w += 1;
      }
    }
  }
  const g = new BufferGeometry();
  const set = (name, a, k) => g.setAttribute(name, new BufferAttribute(a.slice(0, at * k), k));
  set('position', pos, 3); set('normal', nor, 3); set('duv', duv, 2); set('surf', surf, 4); set('color', col, 3);
  g.setIndex(new BufferAttribute(at > 65535 ? idx : new Uint16Array(idx), 1));
  return g;
}

/* ——— Eyes ——— */
/** One ball: the white, an iris set back behind clear glass, the pupil, and the shade the lids throw on it. */
export function eyeMaterial() {
  const u = { uLook: { value: new Matrix4() }, uPupil: { value: 0.95 }, uUp: { value: new Vector3(0, 1, 0) }, uLow: { value: new Vector3(0, -1, 0) } };
  const m = new MeshStandardMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0 });
  m.userData.eye = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vSee;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAt = position; vSee = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz - position;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray;\nuniform sampler2DArray uTiles; uniform mat4 uLook; uniform float uPupil; uniform vec3 uUp, uLow; varying vec3 vAt; varying vec3 vSee;')
      .replace('#include <color_fragment>', `
        vec3 at = normalize(vAt);
        mat3 turn = transpose(mat3(uLook));
        vec3 l = turn * at;
        vec3 v = refract(-normalize(turn * vSee), l, 1. / 1.36);
        // Through the dome to the iris, which lies a little way in
        float deep = max(l.z - .68, 0.);
        vec2 q = l.xy + v.xy * (deep / max(-v.z, .2));
        float r = l.z > 0. ? length(q) : 1.;
        float px = fwidth(r) + .004;
        float fib = texture(uTiles, vec3(atan(q.y, q.x) / 6.28318, r * 1.4, ${TILE.iris}.)).b * 2.;
        vec3 iris = mix(vec3(.15, .026, .001), vec3(.86, .21, .006), clamp(fib * .95 - .14, 0., 1.));
        iris = mix(iris, vec3(1., .40, .03), .42 * (1. - smoothstep(uPupil, uPupil + .09, r)));
        // Light goes in on one side and lands on the other
        iris *= .34 + .42 * clamp(dot(q / max(r, .01), vec2(.45, -.62)) + .35, 0., 1.);
        iris *= 1. - .85 * smoothstep(.585, .668, r);
        vec3 white = mix(vec3(.80, .755, .70), vec3(.70, .56, .47), smoothstep(.62, 1., r) * .55);
        vec3 c = mix(iris, white, smoothstep(.645, .645 + max(.022, px), r));
        c = mix(vec3(.0025, .0018, .0022), c, smoothstep(-px, px, r - uPupil));
        // The lids lie on it and shade it
        float up = -dot(at, uUp), low = -dot(at, uLow);
        float lid = (1. - .74 * exp(-max(up, 0.) * 5.5)) * (1. - .42 * exp(-max(low, 0.) * 7.));
        diffuseColor.rgb = c * lid;`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= mix(.35, 1.25, lid); reflectedLight.directSpecular *= 1.6;');
  };
  m.customProgramCacheKey = () => 'flare-eye';
  return m;
}

/* ——— The wind cover: long soft fur, drawn as thin slices from the skin out, each showing the hairs that reach it ——— */
const SLICES = 15;
export function windscreen() {
  const geo = new CapsuleGeometry(0.2, 0.3, 6, 20);
  const sway = { value: new Vector3(0, -0.5, 0) };
  const m = new MeshStandardMaterial({ color: '#f1e6d2', roughness: 1, metalness: 0, transparent: true, depthWrite: false });
  m.userData.sway = sway;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSway = sway;
    s.uniforms.uTiles = shared.uTiles;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSway; varying float vHigh; varying vec2 vLie;')
      .replace('#include <project_vertex>', `
        // Lies back from the tip, hangs a little, and is late to every move he makes
        vHigh = float(gl_InstanceID) / ${SLICES - 1}.;
        float base = smoothstep(-.36, -.12, position.y);
        vec3 out1 = normalize(vec3(normal.x, normal.y * .75 - .12, normal.z));
        transformed += out1 * vHigh * .205 * (.62 + .38 * base) + uSway * vHigh * vHigh * .085;
        vLie = vec2(uv.x * 4., uv.y * 2.4) + vec2(.035, -.06) * vHigh * vHigh;
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray;\nuniform sampler2DArray uTiles; varying float vHigh; varying vec2 vLie;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float tall = texture(uTiles, vec3(vLie, ${TILE.fur}.)).b;
        float lock = texture(uTiles, vec3(vLie * .31 + .4, ${TILE.fur}.), 1.5).b;
        // Seen from the side the slices would come apart into dots. There the hairs are fuller and their ends fade out.
        float side = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
        float full = smoothstep(.45, 1., side);
        diffuseColor.a = vHigh < .01 ? 1. : smoothstep(vHigh - .05, vHigh + .2 + full * .5, tall * (1.06 - full * .3) + .1 + full * .42);
        diffuseColor.a *= 1. - smoothstep(.12, .8, vHigh) * smoothstep(.45, .85, side);
        diffuseColor.rgb *= mix(vec3(.50, .42, .32), vec3(1.03), smoothstep(0., .8, vHigh)) * (.88 + .3 * lock);`)
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= .15; reflectedLight.directSpecular *= .1; reflectedLight.indirectDiffuse *= 1. + .5 * vHigh;');
  };
  m.customProgramCacheKey = () => 'flare-fur';
  const mesh = new InstancedMesh(geo, m, SLICES);
  const one = new Matrix4();
  for (let i = 0; i < SLICES; i += 1) mesh.setMatrixAt(i, one);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  return mesh;
}

/* ——— The floor: dark where his soles touch it, soft where he only stands over it ——— */
export function floorShadow() {
  const u = { uFeet: { value: [new Vector4(), new Vector4()] }, uRise: { value: new Vector2() }, uOver: { value: new Vector4(0, 1.6, 0, 0.8) }, uHands: { value: [new Vector4(), new Vector4()] }, uAll: { value: 1 } };
  const m = new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 p; void main() { vec4 w = modelMatrix * vec4(position, 1.); p = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      varying vec2 p; uniform vec4 uFeet[2]; uniform vec2 uRise; uniform vec4 uOver; uniform vec4 uHands[2]; uniform float uAll;
      float under(vec3 c, float r) { vec3 d = c - vec3(p.x, 0., p.y); float l = dot(d, d); return clamp(d.y * r * r / (l * sqrt(l)), 0., 1.); }
      void main() {
        float open = 1.;
        for (int i = 0; i < 2; i++) {
          vec2 q = p - uFeet[i].xy;
          float s = uFeet[i].z, c = uFeet[i].w;
          q = vec2(c * q.x - s * q.y, s * q.x + c * q.y) - vec2(0., .13);
          float d = length(q / vec2(.40, .68)) - 1.;
          float up = i == 0 ? uRise.x : uRise.y;
          // Tight and dark under the sole, wide and faint once the foot leaves the floor
          float w = .16 + up * 1.4;
          open *= 1. - .78 * (1. - smoothstep(-w, w * 1.5, d)) / (1. + up * 6.);
          open *= 1. - .34 * exp(-max(d, 0.) * 2.6) / (1. + up * 3.);
        }
        open *= 1. - .62 * under(uOver.xyz, uOver.w);
        open *= 1. - .5 * under(uOver.xyz + vec3(.75, .5, -.7), uOver.w * 1.25);
        open *= 1. - .6 * under(uHands[0].xyz, uHands[0].w);
        open *= 1. - .6 * under(uHands[1].xyz, uHands[1].w);
        vec2 e = abs(p) / vec2(2.05, 1.2);
        float fade = 1. - smoothstep(.45, 1., length(e));
        gl_FragColor = vec4(.045, .032, .022, (1. - open) * fade * uAll * .86);
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(4.1, 2.4), m);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.005;
  mesh.userData.floor = u;
  return mesh;
}

/* ——— The studio he is lit by, seen only as reflections ——— */
function room(renderer, back, panels, blur) {
  const s = new Scene();
  s.background = new Color(back);
  const made = [];
  for (const [w, h, x, y, z, color, k] of panels) {
    // No height: a round one
    const m = new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k), side: 2 });
    const p = new Mesh(h ? new PlaneGeometry(w, h) : new CircleGeometry(w / 2, 40), m);
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    s.add(p);
    made.push(p);
  }
  const g = new PMREMGenerator(renderer);
  const t = g.fromScene(s, blur).texture;
  g.dispose();
  made.forEach((p) => { p.geometry.dispose(); p.material.dispose(); });
  return t;
}
export function studio(renderer) {
  return room(renderer, '#4a4847', [
    [5, 5, -5.6, 5.4, 6.4, '#fff3e2', 7.5], [3.4, 3.4, -5.6, 5.4, 6.3, '#fff3e2', 5],
    [5, 6, 9, 3.2, 3, '#eef3ff', 2.6],
    [2.4, 8, 7, 3, -7, '#ffc35c', 7], [2.4, 8, -8, 3, -6, '#e6edff', 6],
    [8, 5, 0, 9, -1, '#ffffff', 3.2],
    [18, 18, 0, -7, 0, '#8d857a', 1],
  ], 0.03);
}
/** A window off to his other side: two panes across and three down, sky above and leaves below. */
const PANES = [0, 1, 2, 3, 4, 5].map((i) => { const a = 0.60 + (i % 2) * 0.215; const y = 1.7 + Math.floor(i / 2) * 2.5; return [1.95, 2.2, Math.sin(a) * 11, y, Math.cos(a) * 11, ['#c3cf9f', '#e6eef4', '#f7fbff'][Math.floor(i / 2)], [2.4, 3.8, 4.6][Math.floor(i / 2)]]; });
/** What his eyes see: a dim room, one big window of light up high and a small one low down. */
export function eyeRoom(renderer) {
  return room(renderer, '#1b1917', [
    [5, 0, 0.5, 4.9, 9, '#fffaf2', 46], [2.2, 0, 6.2, -3.4, 6.4, '#fff3e4', 18],
    ...PANES,
    [4, 7, 10, 1.2, -1.6, '#e8efff', 3], [9, 3, 0, 9, 1, '#fff4e6', 4], [18, 18, 0, -8, 0, '#6d5c48', 1],
  ], 0.004);
}

const t3 = new Vector3();
/** Where a joint is on screen space's side, for the shade it throws on what is next to it. */
export function near(i, object, x, y, z, r, camera) {
  t3.set(x, y, z);
  object.localToWorld(t3);
  t3.applyMatrix4(camera.matrixWorldInverse);
  shared.uNear.value[i].set(t3.x, t3.y, t3.z, r);
}
