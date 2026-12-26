/**
 * What Flare is made of, for real: velvet, cotton twill, ribbed knit, suede, rubber, blackened steel, brass and glass.
 *
 * This is the live version. scripts/site/cinema/render.py makes the film version from the same model with the same list of
 * materials, and docs/FLARE-CHARACTER-STANDARDS.md says what both have to look like. Change one, look at the other.
 *
 * It has to run on a phone, so everything here is one surface program that looks up its texture once:
 *   - every piece carries what it is made of (surf) and how its texture is laid on (duv), so pieces still weld together
 *   - shade where he touches himself (chin on collar, arm on jacket) is worked out per corner, not per pixel
 *   - his eyes are one ball each, painted by the program, with the iris set back behind clear glass
 */
import {
  BufferAttribute, BufferGeometry, CircleGeometry, Color, DataArrayTexture, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RGBAFormat, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three';

/* ——— Textures: one small stack of tiles, made here so there is nothing to download ——— */
const S = 256;
/** The order of the stack. */
const TILE = { velvet: 0, twill: 1, knit: 2, leather: 3, brushed: 4, soft: 5, braid: 6, teeth: 7, suede: 8, iris: 9 };
const COUNT = 10;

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
/** n short hairs, l long, laid down one over another. wild: how much each goes its own way. */
function hairs(n, l, wild, seed) {
  const r = dice(seed);
  const lie = noise(4, 4, seed + 1);
  const out = new Float32Array(S * S);
  for (let i = 0; i < n; i += 1) {
    let x = r() * S;
    let y = r() * S;
    const a = Math.PI / 2 + (lie[Math.floor(y) * S + Math.floor(x)] - 0.5) * 3 + (r() - 0.5) * 2 * wild;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const top = 0.35 + r() * 0.65;
    for (let k = 0; k < l; k += 1) {
      const p = (Math.floor(y) & 255) * S + (Math.floor(x) & 255);
      const h = top * (0.45 + 0.55 * (k / l));
      if (h > out[p] || r() < 0.3) out[p] = h;
      x += dx; y += dy;
    }
  }
  return out;
}

/** Each tile: h how high, c how light (1 is the plain color), r how rough (0 is the plain roughness). */
const PAINT = [
  // Velvet: thousands of short hairs, each lying its own way, in soft patches
  () => { const fine = hairs(15000, 9, 0.9, 3); const patch = layers(5, 5, 7); return (p) => [fine[p] * 0.55, 0.80 + fine[p] * 0.20 + patch[p] * 0.14, 0]; },
  // Twill: slanted threads
  () => { const n = noise(128, 128, 11); const wear = layers(6, 6, 13); return (p, x, y) => { const a = Math.sin(((x + y) / S) * TAU * 28); const b = Math.sin(((x - y * 2) / S) * TAU * 28); const h = a * 0.55 + b * 0.1 + n[p] * 0.7; return [h, 0.93 + a * 0.035 + (n[p] - 0.5) * 0.07 + (wear[p] - 0.5) * 0.10, 0]; }; },
  // Ribbed knit: eight ribs across, with the loops of the yarn in them
  () => { const n = noise(128, 128, 17); return (p, x, y) => { const rib = Math.abs(Math.sin((x / S) * Math.PI * 8)); const loop = Math.sin((y / S) * TAU * 16 + rib * 2.4); return [rib * 3.4 + loop * 0.35 + n[p] * 0.5, 0.42 + rib * 0.66 + loop * 0.05 + (n[p] - 0.5) * 0.16, 0]; }; },
  // Leather and rubber: fine cells, with scuffs
  () => {
    const n = 26;
    const r = dice(23);
    const at = Array.from({ length: n * n }, () => [r(), r()]);
    const scuff = layers(7, 16, 29, [0.4, 0.3, 0.3]);
    return (p, x, y) => {
      const u = (x / S) * n;
      const v = (y / S) * n;
      const i = Math.floor(u);
      const j = Math.floor(v);
      let d = 9;
      for (let b = -1; b < 2; b += 1) for (let a = -1; a < 2; a += 1) { const q = at[((j + b + n) % n) * n + ((i + a + n) % n)]; const dx = i + a + q[0] - u; const dy = j + b + q[1] - v; d = Math.min(d, dx * dx + dy * dy); }
      const s = Math.max(0, scuff[p] - 0.58) * 4;
      return [(1 - Math.sqrt(d)) * 0.9 - s * 0.3, 0.985 + (scuff[p] - 0.5) * 0.08 - Math.min(0.16, s * 0.2), (scuff[p] - 0.5) * 0.5];
    };
  },
  // Brushed steel: long scratches, all one way, and the marks of hands
  () => { const a = noise(200, 5, 31); const b = noise(90, 3, 37); const rub = layers(5, 5, 41); return (p) => [a[p] * 0.7 + b[p] * 0.3, 0.96 + (a[p] - 0.5) * 0.06 + (rub[p] - 0.5) * 0.10, (rub[p] - 0.5) * 0.34 + (a[p] - 0.5) * 0.06]; },
  // Soft-touch rubber: almost nothing, until the light slides over it
  () => { const n = noise(150, 150, 43); const rub = layers(5, 5, 47); return (p) => [n[p] * 0.5, 0.965 + (rub[p] - 0.5) * 0.14 + (n[p] - 0.5) * 0.04, (rub[p] - 0.5) * 0.45]; },
  // Braid: laces and the cable his tail is
  () => { const n = noise(128, 128, 53); return (p, x, y) => { const h = Math.sin(((x + y) / S) * TAU * 8) * Math.sin(((x - y) / S) * TAU * 8); return [h * 2.6 + n[p] * 0.4, 0.86 + h * 0.30 + (n[p] - 0.5) * 0.1, -h * 0.12]; }; },
  // Zip teeth
  () => (p, x) => { const t = Math.sin((x / S) * TAU * 12); const h = Math.max(-0.5, Math.min(0.6, t * 1.4)); return [h * 5, h > -0.2 ? 1 : 0.16, 0]; },
  // Suede: a nap that lies two ways
  () => { const a = hairs(16000, 6, 2.4, 59); const patch = layers(6, 6, 61); return (p) => [a[p] * 0.7, 0.80 + a[p] * 0.24 + (patch[p] - 0.5) * 0.34, 0]; },
  // Iris: around is x, from the pupil out is y
  () => { const a = noise(64, 3, 67); const b = noise(180, 5, 71); return (p) => [0, 0.40 + a[p] * 0.75 + b[p] * 0.45, 0]; },
];
/** How deep each tile is worn. */
const DEPTH = [1.0, 0.8, 1.0, 0.26, 0.13, 0.35, 1.0, 1.0, 0.9, 0];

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
          const v = at(p, x, y);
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

/**
 * One surface program for everything but his eyes and the fur on the mic.
 * color: for the pieces that change color as one (the jacket). The rest carry their own.
 */
export function surface(color = '#ffffff', extra = {}) {
  const m = new MeshStandardMaterial({ color, vertexColors: true, roughness: 1, metalness: 0, ...extra });
  m.userData.real = true;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec4 surf; attribute vec2 duv; varying vec4 vSurf; varying vec2 vDuv; varying float vShade;${NEAR_GLSL}`)
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvSurf = surf; vDuv = duv; vShade = shade(mvPosition.xyz, normalize(transformedNormal));');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nprecision mediump sampler2DArray;\nuniform sampler2DArray uTiles; varying vec4 vSurf; varying vec2 vDuv; varying float vShade;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec4 tile = texture(uTiles, vec3(vDuv, vSurf.x));
        float soft = max(vSurf.w, 0.);
        float gets = 1. + min(vSurf.w, 0.);
        diffuseColor.rgb *= tile.b * 2.;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vSurf.y + (tile.a - .5) * .5, .07, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vSurf.z;')
      .replace('#include <normal_fragment_maps>', `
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
          vec3 q = vec3(vShade);
          vec3 ao = max(q, ((q * (2.04 * a - .33) - 4.8 * a + .64) * q + 2.76 * a + .69) * q);
          reflectedLight.indirectDiffuse *= ao;
          reflectedLight.indirectSpecular *= vShade * vShade;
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
          reflectedLight.directSpecular *= 1. - soft * .85;
          reflectedLight.indirectSpecular *= 1. - soft * .8;
        }`);
  };
  m.customProgramCacheKey = () => 'flare-surface';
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
  fur: stuff('velvet', '#ea9f09', 0.85, 0.94, 0, 0.8),
  brow: stuff('velvet', '#1c181a', 0.7, 0.95, 0, 0.6),
  muzzle: stuff('velvet', '#ffeccb', 1.2, 0.9, 0, 0.8),
  petal: stuff('soft', '#dc7600', 1.5, 0.56, 0, 0.35),
  pad: stuff('soft', '#ef8a00', 1.0, 0.6, 0, 0.5),
  suede: stuff('suede', '#cf7000', 0.95, 0.95, 0, 0.75),
  white: stuff('leather', '#f3ebdd', 0.8, 0.52, 0, 0.12),
  rubber: stuff('leather', '#e6dccb', 0.6, 0.66, 0, 0.1),
  sole: stuff('leather', '#1d1a1c', 0.5, 0.7, 0, 0),
  sock: stuff('knit', '#fbf5ea', 0.34, 0.95, 0, 0.5, true),
  jacket: stuff('twill', '#f2f2f2', 0.9, 0.92, 0, 0.55, true),
  trim: stuff('knit', '#ffffff', 0.36, 0.95, 0, 0.45, true),
  pants: stuff('twill', '#262328', 0.7, 0.9, 0, 0.4, true),
  dark: stuff('soft', '#1d1a1c', 0.8, 0.55, 0, 0.05),
  line: stuff('soft', '#2a1409', 0.8, 0.5, 0, 0.1),
  nose: stuff('leather', '#100d0e', 0.42, 0.42, 0, 0),
  lace: stuff('braid', '#1d1a1c', 0.3, 0.92, 0, 0.3, true),
  cable: stuff('braid', '#ffae12', 0.38, 0.6, 0, 0.2, true),
  gold: stuff('soft', '#ffb52a', 0.8, 0.32, 1, 0),
  mark: stuff('soft', '#ffb41c', 1.2, 0.4, 0.55, 0),
  zip: stuff('teeth', '#f8ae1e', 0.46, 0.36, 1, 0, true),
  blade: stuff('brushed', '#69666a', 1.25, 0.47, 0.86, 0),
  barrel: { ...stuff('brushed', '#4b4644', 1.1, 0.42, 0.75, 0, true), turned: true },
  mouth: stuff('soft', '#4a130c', 0.7, 0.6, 0, -0.88),
  tongue: stuff('leather', '#e8604c', 0.34, 0.4, 0, -0.4),
  tooth: stuff('soft', '#fff6e6', 1.2, 0.26, 0, -0.15),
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
/** Real blades are dished a little, so light slides across them, and the paint is rubbed thin along the edges. */
export function bladed(geo) {
  const P = geo.attributes.position;
  const N = geo.attributes.normal;
  const rub = new Float32Array(P.count);
  for (let i = 0; i < P.count; i += 1) {
    const x = P.getX(i);
    const y = P.getY(i);
    const z = N.getZ(i);
    rub[i] = z > 0.2 && z < 0.96 ? 0.55 + 0.45 * Math.sin(y * 9 + x * 4) : 0;
    if (z > 0.9) { nn.set(N.getX(i) + x * 0.42, N.getY(i) + (y - 0.6) * 0.3, z).normalize(); N.setXYZ(i, nn.x, nn.y, nn.z); }
  }
  geo.userData.rub = rub;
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
  const { rub } = geo.userData;
  if (rub) for (let i = 0; i < n; i += 1) { const k = 1 + rub[i] * 0.9; for (let j = 0; j < 3; j += 1) col[i * 3 + j] *= k; surf[i * 4 + 1] -= rub[i] * 0.08; }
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
        vec3 white = mix(vec3(.95, .915, .87), vec3(.86, .70, .60), smoothstep(.62, 1., r) * .55);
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

/* ——— The wind cover: long soft fur, in clumps, on a dark core ——— */
const HAIRS = 2200;
export function windscreen() {
  // One lock of hair: three thin sides that come to a point
  const rows = [[0, 0.8], [0.45, 1], [1, 0]];
  const pos = [];
  const nor = [];
  const high = [];
  const idx = [];
  rows.forEach(([h, w]) => { for (let j = 0; j < 3; j += 1) { const a = (j / 3) * TAU; pos.push(Math.cos(a) * w * 0.0135, h * 0.2, Math.sin(a) * w * 0.0135); nor.push(Math.cos(a) * 0.16, 0.98, Math.sin(a) * 0.16); high.push(h); } });
  for (let r = 0; r < 2; r += 1) for (let j = 0; j < 3; j += 1) { const a = r * 3 + j; const b = r * 3 + ((j + 1) % 3); idx.push(a, a + 3, b); if (!r) idx.push(b, a + 3, b + 3); }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3));
  geo.setAttribute('high', new BufferAttribute(new Float32Array(high), 1));
  geo.setIndex(idx);
  const sway = { value: new Vector3(0, -0.5, 0) };
  const m = new MeshStandardMaterial({ color: '#fbeed6', roughness: 1, metalness: 0 });
  m.userData.sway = sway;
  m.onBeforeCompile = (s) => {
    s.uniforms.uSway = sway;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float high; uniform vec3 uSway; varying float vHigh;')
      .replace('#include <defaultnormal_vertex>', `#include <defaultnormal_vertex>
        // Lit as one soft shape, not as two thousand spikes
        vec3 out1 = normalize(vec3(instanceMatrix[3].x, instanceMatrix[3].y * .45, instanceMatrix[3].z));
        transformedNormal = normalMatrix * normalize(mix(normalize(mat3(instanceMatrix) * objectNormal), out1, .62));`)
      .replace('#include <project_vertex>', `
        // Hangs a little, and is late to every move he makes
        vHigh = high;
        vec4 mvPosition = instanceMatrix * vec4(transformed, 1.);
        mvPosition.xyz += uSway * high * high * .13;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vHigh;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(vec3(.46, .38, .28), vec3(1.), smoothstep(0., .62, vHigh));')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= .15; reflectedLight.directSpecular *= .1;');
  };
  m.customProgramCacheKey = () => 'flare-fur';
  const mesh = new InstancedMesh(geo, m, HAIRS);
  const r = dice(7);
  const one = new Matrix4();
  const turn = new Quaternion();
  const up = new Vector3(0, 1, 0);
  const c = new Color();
  // Locks lean together, the way fur does once it has been handled
  const clumps = Array.from({ length: 90 }, () => [r() - 0.5, r() - 0.5, r() - 0.5, 0.8 + r() * 0.3, 0.8 + r() * 0.25]);
  for (let i = 0; i < HAIRS; i += 1) {
    const f = (i + 0.5) / HAIRS;
    const a = i * 2.39996;
    const y = -0.345 + f * 0.69;
    const w = Math.abs(y) > 0.15 ? Math.sqrt(Math.max(0, 0.04 - (Math.abs(y) - 0.15) ** 2)) : 0.2;
    const k = clumps[Math.floor(f * 15) * 6 + Math.floor((((a % TAU) / TAU) * 6 + (Math.floor(f * 15) % 2) * 0.5) % 6)];
    pa.set(Math.cos(a) * w, y, Math.sin(a) * w);
    pb.set(Math.cos(a) * (0.12 + w * 2.1), y > 0.15 ? (y - 0.15) * 7 - 0.85 : -0.9, Math.sin(a) * (0.12 + w * 2.1)).normalize();
    pb.x += k[0] * 0.9 + (r() - 0.5) * 0.24; pb.y += k[1] * 0.7 + (r() - 0.5) * 0.24; pb.z += k[2] * 0.9 + (r() - 0.5) * 0.24;
    turn.setFromUnitVectors(up, pb.normalize());
    const l = k[3] * (0.86 + r() * 0.22) * (y > 0.2 ? 1 - (y - 0.2) * 2.2 : 1);
    mesh.setMatrixAt(i, one.compose(pa, turn, pc.set(1, l, 1)));
    mesh.setColorAt(i, c.setScalar(k[4] * (0.86 + r() * 0.14) * (0.9 + 0.1 * f)));
  }
  mesh.frustumCulled = false;
  // Strands this thin only sparkle in a shadow map. The dark at their roots does that job.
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
/** What his eyes see: a dim room, one big window of light up high and a small one low down. */
export function eyeRoom(renderer) {
  return room(renderer, '#1b1917', [
    [5, 0, 0.5, 4.9, 9, '#fffaf2', 46], [2.2, 0, 6.2, -3.4, 6.4, '#fff3e4', 18],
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
