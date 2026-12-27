/** Small things every set is built from. */
import { BoxGeometry, BufferAttribute, CanvasTexture, CylinderGeometry, Euler, Matrix4, Mesh, Quaternion, RepeatWrapping, SphereGeometry, SRGBColorSpace, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOGO_H, LOGO_PATH, LOGO_W } from '../cue/logo.js';

const M = new Matrix4();
const Q = new Quaternion();
const E = new Euler();
const ONE = new Vector3(1, 1, 1);
/** Moves a shape into place for good. */
export const put = (geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => geo.applyMatrix4(M.compose(new Vector3(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), ONE));
export const box = (w, h, d, ...at) => put(new BoxGeometry(w, h, d), ...at);
export const rod = (r, h, ...at) => put(new CylinderGeometry(r, r, h, 14), ...at);
export const ball = (r, ...at) => put(new SphereGeometry(r, 18, 14), ...at);
/** Many shapes, one draw. */
export const weld = (list) => { const all = mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))); list.forEach((g) => g.dispose()); return all; };
/**
 * Joins every still piece under a joint into one shape per surface, so a whole character takes a few drawing steps, not
 * a hundred. joints: whatever moves, or shows and hides, on its own. A joint has to sit right under another one.
 */
export function fuse(root, joints = new Set()) {
  const bins = new Map();
  const gone = [];
  const walk = (o, at) => [...o.children].forEach((k) => {
    if (joints.has(k)) { fuse(k, joints); return; }
    k.updateMatrix();
    const m = new Matrix4().multiplyMatrices(at, k.matrix);
    if (k.isMesh) {
      const g = k.geometry;
      g.applyMatrix4(m);
      if (!g.index) g.setIndex(new BufferAttribute(Uint32Array.from({ length: g.attributes.position.count }, (_, i) => i), 1));
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      const key = `${k.material.uuid}${k.castShadow}`;
      if (!bins.has(key)) bins.set(key, { material: k.material, cast: k.castShadow, receive: k.receiveShadow, list: [] });
      bins.get(key).list.push(g);
      gone.push(k);
    }
    walk(k, m);
  });
  walk(root, new Matrix4());
  gone.forEach((k) => k.removeFromParent());
  for (const { material, cast, receive, list } of bins.values()) {
    const m = new Mesh(list.length > 1 ? mergeGeometries(list) : list[0], material);
    m.castShadow = cast; m.receiveShadow = receive;
    root.add(m);
  }
  return root;
}

/**
 * A picture drawn by hand, used as a surface.
 * @param {number} w
 * @param {number} h
 * @param {(g: CanvasRenderingContext2D, w: number, h: number) => void} draw
 * @param {{ color?: boolean, repeat?: number[] }} [look]
 */
export function paint(w, h, draw, { color = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new CanvasTexture(c);
  if (color) t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** Fine even grain: foam, cloth, plaster. deep: 0 to 1. */
export const grit = (next, deep = 1, repeat = [3, 3], size = 128) => paint(size, size, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) { const v = 150 + (next() - 0.5) * 210 * deep; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
}, { color: false, repeat });

/** Metal brushed one way. */
export const brushed = (next, repeat = [1, 1], down = false) => paint(256, 256, (g) => {
  g.fillStyle = '#8c8c8c';
  g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 900; i += 1) { g.fillStyle = `rgba(${next() > 0.5 ? '255,255,255' : '0,0,0'},${0.03 + next() * 0.1})`; const a = next() * 256; const b = next() * 256 - 60; const l = 60 + next() * 200; if (down) g.fillRect(a, b, 1, l); else g.fillRect(b, a, l, 1); }
}, { color: false, repeat });

/** Our mark, w wide, with its top left corner at x, y. */
export function logo(g, x, y, w, color) {
  g.save();
  g.translate(x, y);
  g.scale(w / LOGO_W, w / LOGO_W);
  g.fillStyle = color;
  g.fill(new Path2D(LOGO_PATH));
  g.restore();
  return (LOGO_H / LOGO_W) * w;
}
/** Everything here is drawn with the site's own type once it has arrived. */
export const type = () => Promise.race([Promise.all([document.fonts.load('800 40px Poppins'), document.fonts.load('700 20px Inter')]).catch(() => {}), new Promise((go) => setTimeout(go, 1200))]);
export const FONT = 'Poppins, Inter, sans-serif';
