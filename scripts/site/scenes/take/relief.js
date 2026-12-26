/**
 * A photo with real depth, for shots 1, 3 and 6.
 *
 * The photo is cut into layers (scripts/site/take/depth.py): the room, and whoever is in front of it. Each layer is a sheet that
 * stands as far away as things really were, seen from exactly where the photo was taken. From there it is the photo, untouched.
 * A small step to the side and there is room behind them.
 */
import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, LinearMipmapLinearFilter } from 'three';

/** The gray pictures as plain numbers. @param {any} t a texture @param {number} tiles how many are stacked in it */
export function numbers(t, tiles, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h * tiles; const g = /** @type {CanvasRenderingContext2D} */ (c.getContext('2d', { willReadFrequently: true })); g.setTransform(1, 0, 0, -1, 0, h * tiles); g.drawImage(t.image, 0, 0, w, h * tiles); // a picture for the screen arrives upside down
  const d = g.getImageData(0, 0, w, h * tiles).data; return Array.from({ length: tiles }, (_, k) => { const o = new Uint8Array(w * h); for (let i = 0; i < w * h; i += 1) o[i] = d[(k * w * h + i) * 4]; return o; });
}
/** @param {Uint8Array[]} four one picture for each of red, green, blue and alpha: raw numbers, bottom row first */
export function packed(four, w, h) {
  const d = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const i = (y * w + x) * 4; const s = (h - 1 - y) * w + x; for (let k = 0; k < 4; k += 1) d[i + k] = four[k] ? four[k][s] : 255; }
  const t = new DataTexture(d, w, h); t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/**
 * One layer, as a sheet of points standing where things were.
 * @param {Uint8Array} near how near, 0 to 255, first row on top @param {(n: number) => number} away from nearness to meters
 * @param {{ w: number, h: number, wide: number, tall: number, over?: number, cut?: Uint8Array, cw?: number, ch?: number, fine?: number }} o wide, tall: the photo at one meter. over: how much room to add around it
 */
export function sheet(near, away, { w, h, wide, tall, over = 0, cut, cw = w, ch = h, fine = 2 }) {
  const nx = Math.round((w / fine) * (1 + over * 2)); const ny = Math.round((h / fine) * (1 + over * 2)); const at = new Float32Array((nx + 1) * (ny + 1) * 3); const uv = new Float32Array((nx + 1) * (ny + 1) * 2); const on = new Uint8Array(nx * ny); const index = [];
  const read = (u, v) => { // between four points, held at the edges
    const x = Math.min(w - 1.001, Math.max(0, u * w - 0.5)); const y = Math.min(h - 1.001, Math.max(0, (1 - v) * h - 0.5)); const i = Math.floor(x); const j = Math.floor(y); const a = x - i; const b = y - j; const k = j * w + i;
    return ((near[k] * (1 - a) + near[k + 1] * a) * (1 - b) + (near[k + w] * (1 - a) + near[k + w + 1] * a) * b) / 255;
  };
  for (let j = 0, n = 0; j <= ny; j += 1) for (let i = 0; i <= nx; i += 1, n += 1) {
    const u = -over + (i / nx) * (1 + over * 2); const v = -over + (j / ny) * (1 + over * 2); const z = away(read(u, v));
    at[n * 3] = (u - 0.5) * wide * z; at[n * 3 + 1] = (v - 0.5) * tall * z; at[n * 3 + 2] = -z; uv[n * 2] = u; uv[n * 2 + 1] = v;
  }
  if (cut) for (let y = 0; y < ch; y += 1) for (let x = 0; x < cw; x += 1) if (cut[y * cw + x] > 5) { const i = Math.floor((x / cw) * nx); const j = Math.floor((1 - (y + 0.5) / ch) * ny); for (let b = -1; b < 2; b += 1) for (let a = -1; a < 2; a += 1) if (i + a >= 0 && i + a < nx && j + b >= 0 && j + b < ny) on[(j + b) * nx + i + a] = 1; }
  for (let j = 0; j < ny; j += 1) for (let i = 0; i < nx; i += 1) { if (cut && !on[j * nx + i]) continue; const a = j * (nx + 1) + i; const c = a + nx + 1; index.push(a, a + 1, c + 1, a, c + 1, c); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(at, 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(index); return g;
}
export const LIGHT = `
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec3 lin(vec3 c){ return c * c * (c * .305 + .695); }
vec3 out1(vec3 c){ c = min(c, vec3(.7)) + (1. - exp(-max(c - .7, vec3(0.)) * 1.9)) * .3; return linearToOutputTexel(vec4(c, 1.)).rgb + (hash(gl_FragCoord.xy * .731) - .5) / 220.; }`;
