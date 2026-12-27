/**
 * What the sample characters can put on: hats, glasses, something to wear, something to carry, and a company's own logo.
 * Each piece is cut to fit whoever it is for. A body says how wide it is at a height (r, or box for the little house), where
 * its face and arms are, how low its mouth goes (low), and where a hat sits (hat). Hats are made one unit wide.
 */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, Group, LatheGeometry, Mesh, PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { fuse, put } from './kit.js';
import { clamp, mix, smooth } from './mark.js';

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;
const lathe = (pts, n = 40) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
const mesh = (geo, mat) => { const o = new Mesh(geo, mat); o.castShadow = o.receiveShadow = true; return o; };

/** How far out a body goes at a height, facing a. 0 is the front. Under its mouth, cloth hangs straight down. */
function reach(b, a, y, out) {
  if (b.box) { const [w, d] = [b.box[0] + out, b.box[1] + out]; const s = Math.abs(Math.sin(a)); const c = Math.abs(Math.cos(a)); return 1 / Math.pow(Math.pow(s / w, 12) + Math.pow(c / d, 12), 1 / 12); }
  return Math.max(b.r(Math.max(0.02, y)), y < b.low ? b.r(b.low) * 0.99 : 0) + out;
}

/**
 * A piece of cloth with some thickness. at(u, v) gives a direction to face, a height and how far out, for u across and v down.
 */
function sheet(at, nu, nv, thick = 0.035) {
  const pos = []; const idx = [];
  const P = (u, v, k) => { const [a, y, r] = at(u, v); const q = r - k; return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  const grid = (k, flip) => { const base = pos.length / 3; for (let j = 0; j <= nv; j += 1) for (let i = 0; i <= nu; i += 1) pos.push(...P(i / nu, j / nv, k)); for (let j = 0; j < nv; j += 1) for (let i = 0; i < nu; i += 1) { const n = base + j * (nu + 1) + i; const q = [n, n + nu + 1, n + 1, n + 1, n + nu + 1, n + nu + 2]; idx.push(...(flip ? q.reverse() : q)); } };
  grid(0, false); grid(thick, true);
  // The edges, all the way round
  const ring = []; for (let i = 0; i <= nu; i += 1) ring.push([i / nu, 0]); for (let j = 1; j <= nv; j += 1) ring.push([1, j / nv]); for (let i = nu - 1; i >= 0; i -= 1) ring.push([i / nu, 1]); for (let j = nv - 1; j >= 0; j -= 1) ring.push([0, j / nv]);
  const base = pos.length / 3; ring.forEach(([u, v]) => pos.push(...P(u, v, 0), ...P(u, v, thick)));
  for (let i = 0; i < ring.length - 1; i += 1) { const n = base + i * 2; idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(Float32Array.from({ length: (pos.length / 3) * 2 }, (_, i) => (i % 2 ? pos[((i - 1) / 2) * 3 + 1] : Math.atan2(pos[(i / 2) * 3], pos[(i / 2) * 3 + 2])) * 0.6), 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** A band all the way around, or part of the way. */
const band = (b, y0, y1, out, a0 = -Math.PI, a1 = Math.PI) => sheet((u, v) => [mix(a0, a1, u), mix(y1, y0, v), reach(b, mix(a0, a1, u), mix(y1, y0, v), out + Math.sin(v * Math.PI) * 0.012)], 48, 2, 0.05);
const tube = (pts, r, n = 16, s = 8) => new TubeGeometry(new CatmullRomCurve3(pts.map((q) => new Vector3(...q))), n, r, s);

/* ——— Hats. One unit wide, sitting on the floor of their own little world. ——— */
/** How far out a cap is at a height, so a logo can lie on the front of it. */
const crownOf = { cap: (y) => Math.sqrt(Math.max(0, 1 - (y / 0.82) ** 2)), hard: (y) => 1.005 * Math.sqrt(Math.max(0, 1 - (y / 0.84) ** 2)), beanie: () => 1.075, chef: () => 0.93 };
const dome = (h, n = 40, rise = 14) => lathe(Array.from({ length: rise + 1 }, (_, i) => { const t = (i / rise) * Math.PI * 0.5; return [Math.cos(t), Math.sin(t) * h]; }), n);
const HATS = {
  cap(m) {
    const g = new Group();
    g.add(mesh(dome(0.82), m.cloth), mesh(put(new SphereGeometry(0.07, 10, 8), 0, 0.83, 0), m.cloth));
    // The brim: out in front, a little rounded, and dipping at the end
    g.add(mesh(sheet((u, v) => { const a = mix(-1.16, 1.16, u); const k = Math.cos((a / 1.16) * Math.PI * 0.5) ** 0.55; const r = 0.94 + v * 0.66 * k; return [a, 0.07 - 0.16 * v * v * k - Math.abs(a) * 0.03, r]; }, 22, 5, 0), m.cloth));
    const under = sheet((u, v) => { const a = mix(1.16, -1.16, u); const k = Math.cos((a / 1.16) * Math.PI * 0.5) ** 0.55; const r = 0.94 + v * 0.66 * k; return [a, 0.03 - 0.16 * v * v * k - Math.abs(a) * 0.03, r]; }, 22, 5, 0);
    g.add(mesh(under, m.ink), mesh(put(new TorusGeometry(0.985, 0.03, 6, 40), 0, 0.03, 0, Math.PI / 2), m.cloth));
    return g;
  },
  hard(m) {
    const g = new Group();
    g.add(mesh(dome(0.84), m.shell));
    g.add(mesh(lathe([[0.97, 0.1], [1.14, 0.035], [1.17, 0.0], [1.13, -0.02], [0.95, 0.02]], 40).scale(1, 1, 1.05).translate(0, 0, 0.05), m.shell));
    // Ribs over the top, front to back
    for (const [x, w] of [[0, 0.1], [-0.3, 0.05], [0.3, 0.05]]) { const pts = []; for (let i = 0; i <= 14; i += 1) { const t = mix(0.92, Math.PI - 0.32, i / 14); const k = Math.sqrt(1 - x * x); pts.push([x, Math.sin(t) * 0.84 * k + 0.005, Math.cos(t) * k]); } g.add(mesh(tube(pts, w, 16, 7), m.shell)); }
    return g;
  },
  chef(m) {
    const g = new Group();
    g.add(mesh(lathe([[0.93, 0], [0.95, 0.02], [0.93, 0.44], [0.9, 0.46]], 40), m.linen));
    const puff = lathe([[0.86, 0.4], [1.12, 0.62], [1.26, 0.86], [1.2, 1.08], [0.9, 1.24], [0.45, 1.3], [0, 1.3]], 84); const p = puff.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i), p.getZ(i)); const r = Math.hypot(p.getX(i), p.getZ(i)); const y = p.getY(i); const k = 1 + Math.sin(a * 13) * 0.055 * smooth(0.3, 0.9, r) + Math.sin(a * 5 + 1) * 0.03; p.setXYZ(i, Math.sin(a) * r * k, y + Math.sin(a * 4) * 0.05 * smooth(0.5, 1.1, y), Math.cos(a) * r * k); }
    puff.computeVertexNormals();
    g.add(mesh(puff, m.linen));
    return g;
  },
  beanie(m) {
    const g = new Group();
    const cap = dome(1.0, 96, 12); const p = cap.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i), p.getZ(i)); const k = 1 + Math.sin(a * 24) * 0.014; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } cap.computeVertexNormals();
    const cuff = lathe([[0.98, 0.0], [1.06, 0.02], [1.085, 0.17], [1.06, 0.33], [0.98, 0.35]], 96); const q = cuff.attributes.position;
    for (let i = 0; i < q.count; i += 1) { const a = Math.atan2(q.getX(i), q.getZ(i)); const k = 1 + Math.sin(a * 24) * 0.012; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * k); } cuff.computeVertexNormals();
    g.add(mesh(cap, m.cloth), mesh(cuff, m.cloth));
    const pom = new SphereGeometry(0.26, 18, 14); const s = pom.attributes.position; for (let i = 0; i < s.count; i += 1) { const k = 1 + Math.sin(i * 12.9898) * 0.07; s.setXYZ(i, s.getX(i) * k, s.getY(i) * k, s.getZ(i) * k); } pom.computeVertexNormals();
    g.add(mesh(put(pom, 0, 1.13, 0), m.linen));
    return g;
  },
  crown(m) {
    const g = new Group(); const tip = (a) => Math.abs(((((a / TAU) * 6) % 1) + 1) % 1 - 0.5) * 2;
    g.add(mesh(sheet((u, v) => { const a = u * TAU; const top = 0.34 + 0.44 * tip(a) ** 1.2; return [a, mix(top, 0, v), 0.86 + 0.1 * (1 - v)]; }, 72, 3, 0.05), m.gold), mesh(put(new TorusGeometry(0.87, 0.055, 8, 44), 0, 0.05, 0, Math.PI / 2), m.gold));
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * TAU; g.add(mesh(put(new SphereGeometry(0.085, 12, 10), Math.sin(a) * 0.96, 0.84, Math.cos(a) * 0.96), m.gold)); const c = ((i + 0.5) / 6) * TAU; g.add(mesh(put(new SphereGeometry(0.075, 10, 8).scale(1, 1.15, 0.6), Math.sin(c) * 0.89, 0.22, Math.cos(c) * 0.89, 0, c), m.gem)); }
    return g;
  },
};

/* ——— Glasses. They sit on the eyes, so they need to know where those are. ——— */
const GLASSES = {
  round(m, b, eyes) {
    const g = new Group();
    for (const { at, turn, s } of eyes) {
      g.add(mesh(new TorusGeometry(0.4, 0.034, 8, 40).scale(1, 1.1, 1).rotateY(turn).translate(at[0], at[1], at[2] + 0.13), m.ink));
      const a = s * 82 * RAD; const r = reach(b, a, at[1], 0.04); g.add(mesh(tube([[at[0] + s * 0.39, at[1] + 0.06, at[2] + 0.1 - Math.abs(turn) * 0.3], [Math.sin(s * 60 * RAD) * reach(b, s * 60 * RAD, at[1], 0.09), at[1] + 0.07, Math.cos(s * 60 * RAD) * reach(b, s * 60 * RAD, at[1], 0.09)], [Math.sin(a) * r, at[1] + 0.05, Math.cos(a) * r]], 0.028, 10, 6), m.ink));
    }
    const [l, r] = eyes; const gap = Math.max(0.05, r.at[0] - 0.4); g.add(mesh(tube([[-gap, l.at[1] + 0.08, l.at[2] + 0.17], [0, l.at[1] + 0.16, l.at[2] + 0.21], [gap, r.at[1] + 0.08, r.at[2] + 0.17]], 0.034, 10, 7), m.ink));
    return g;
  },
  shades(m, b, eyes) {
    const g = new Group();
    for (const { at, turn, s } of eyes) {
      const lens = new RoundedBoxGeometry(0.82, 0.68, 0.09, 4, 0.04); const p = lens.attributes.position;
      // Wider at the top, the way the classic ones are
      for (let i = 0; i < p.count; i += 1) { const t = p.getY(i) / 0.68 + 0.5; p.setX(i, p.getX(i) * mix(0.66, 1.02, smooth(0, 0.9, t))); }
      lens.computeVertexNormals();
      g.add(mesh(lens.rotateY(turn).translate(at[0] + s * 0.015, at[1] + 0.03, at[2] + 0.21), m.shade));
      const a = s * 82 * RAD; const r = reach(b, a, at[1], 0.04); g.add(mesh(tube([[at[0] + s * 0.4, at[1] + 0.18, at[2] + 0.17 - Math.abs(turn) * 0.34], [Math.sin(s * 60 * RAD) * reach(b, s * 60 * RAD, at[1], 0.12), at[1] + 0.17, Math.cos(s * 60 * RAD) * reach(b, s * 60 * RAD, at[1], 0.12)], [Math.sin(a) * r, at[1] + 0.12, Math.cos(a) * r]], 0.04, 10, 6), m.shade));
    }
    g.add(mesh(tube([[-0.2, eyes[0].at[1] + 0.17, eyes[0].at[2] + 0.24], [0, eyes[0].at[1] + 0.2, eyes[0].at[2] + 0.27], [0.2, eyes[1].at[1] + 0.17, eyes[1].at[2] + 0.24]], 0.045, 8, 7), m.shade));
    return g;
  },
};

/* ——— Something to wear ——— */
const OUTFITS = {
  bow(m, b) {
    const g = new Group(); const y = b.low - 0.1; const z = reach(b, 0, y, 0.09);
    for (const s of [-1, 1]) { const wing = new RoundedBoxGeometry(0.42, 0.44, 0.18, 4, 0.07); const p = wing.attributes.position; for (let i = 0; i < p.count; i += 1) { const t = clamp(p.getX(i) * s / 0.42 + 0.5); p.setY(i, p.getY(i) * mix(0.36, 1, t ** 0.8)); p.setZ(i, p.getZ(i) * mix(0.6, 1.1, t) - t * t * 0.07); } wing.computeVertexNormals(); g.add(mesh(wing.translate(s * 0.24, y, z), m.cloth)); }
    g.add(mesh(new RoundedBoxGeometry(0.17, 0.23, 0.22, 3, 0.06).translate(0, y, z + 0.03), m.cloth));
    return g;
  },
  apron(m, b) {
    const g = new Group(); const top = b.low; const end = Math.min(-0.24, top - 0.72); const wide = 64 * RAD;
    g.add(mesh(sheet((u, v) => { const a = mix(-1, 1, u) * wide * (1 - 0.32 * smooth(0.72, 1, v) * Math.abs(u * 2 - 1) ** 6); const y = mix(top, end, v); return [a, y, reach(b, a, y, 0.075 + v * 0.07 + Math.sin(a * 9) * 0.012 * v)]; }, 30, 12), m.cloth));
    g.add(mesh(band(b, top - 0.11, top + 0.02, 0.1), m.strap));
    // The pocket, off to one side
    g.add(mesh(sheet((u, v) => { const a = mix(26, 50, u) * RAD; const y = mix(top - 0.24, top - 0.56, v); return [a, y, reach(b, a, y, 0.135 + v * 0.03)]; }, 8, 4, 0.03), m.strap));
    // A bow at the back
    for (const s of [-1, 1]) g.add(mesh(new TorusGeometry(0.15, 0.045, 7, 16).scale(1.35, 0.8, 1).rotateZ(s * 0.35).translate(s * 0.19, top - 0.06, -reach(b, Math.PI, top, 0.13)), m.strap));
    return g;
  },
  belt(m, b) {
    const g = new Group(); const y = b.low - 0.02;
    g.add(mesh(band(b, y - 0.2, y, 0.07), m.leather), mesh(sheet((u, v) => { const a = mix(-10, 10, u) * RAD; const q = mix(y + 0.03, y - 0.23, v); return [a, q, reach(b, a, q, 0.12)]; }, 4, 2, 0.05), m.gold));
    for (const at of [-66, -34, 38, 70]) { const a = at * RAD; const r = reach(b, a, y, 0.17); const box = new Group(); box.position.set(Math.sin(a) * r, y - 0.26, Math.cos(a) * r); box.rotation.y = a;
      box.add(mesh(new RoundedBoxGeometry(0.4, 0.42, 0.2, 3, 0.05), m.leather), mesh(new RoundedBoxGeometry(0.43, 0.13, 0.23, 3, 0.04).translate(0, 0.17, 0), m.strap));
      if (at === -66) box.add(mesh(new CylinderGeometry(0.045, 0.055, 0.6, 10).translate(0.02, 0.38, 0), m.handle), mesh(new RoundedBoxGeometry(0.4, 0.15, 0.15, 3, 0.04).translate(0.02, 0.7, 0), m.steel));
      if (at === 70) box.add(mesh(new RoundedBoxGeometry(0.1, 0.62, 0.05, 2, 0.02).rotateZ(-0.12).translate(-0.06, 0.4, 0), m.gold), mesh(new CylinderGeometry(0.05, 0.05, 0.5, 10).rotateZ(0.12).translate(0.1, 0.34, 0), m.cloth)); g.add(box); }
    return g;
  },
  jacket(m, b) {
    const g = new Group(); const y0 = Math.max(0.03, b.low - 0.72); const y1 = b.arm + 0.52; const open = b.box ? 46 : 47; const out = 0.1 + (b.slack || 0);
    const at = (u) => mix(open * RAD, TAU - open * RAD, u);
    g.add(mesh(sheet((u, v) => { const a = at(u); const y = mix(y1, y0, v); return [a, y, reach(b, a, y, out)]; }, 54, 10, 0.06), m.cloth));
    // The collar stands up and folds over
    g.add(mesh(sheet((u, v) => { const a = at(u); const e = 1 - smooth(0, 0.07, Math.min(u, 1 - u)); return [a, y1 + 0.06 - v * 0.26 - e * 0.07 * v, reach(b, a, y1 - v * 0.2, out + 0.05 + Math.sin(v * Math.PI) * 0.03)]; }, 54, 3, 0.05), m.strap));
    // The cuff around the bottom, and the zip down both sides of the front
    g.add(mesh(sheet((u, v) => { const a = at(u); const y = mix(y0 + 0.15, y0 - 0.03, v); return [a, y, reach(b, a, y, out + 0.03)]; }, 54, 2, 0.06), m.strap));
    for (const s of [-1, 1]) { const a = s * open * RAD; const pts = []; for (let i = 0; i <= 6; i += 1) { const y = mix(y0, y1 - 0.12, i / 6); const r = reach(b, a, y, out + 0.01); pts.push([Math.sin(a) * r, y, Math.cos(a) * r]); } g.add(mesh(tube(pts, 0.032, 12, 6), m.gold)); }
    return g;
  },
  cape(m, b) {
    const g = new Group(); const y1 = b.arm + 0.4; const y0 = -0.42;
    const at = (u) => mix(98 * RAD, 262 * RAD, u);
    g.add(mesh(sheet((u, v) => { const a = at(u) + Math.sin(u * 30) * 0.02 * v; const y = mix(y1, y0, v); return [a, y, Math.max(reach(b, a, Math.max(y, b.low), 0.08), reach(b, a, y, 0.08)) + v * v * 0.5 + Math.sin(u * Math.PI * 9) * 0.075 * v]; }, 60, 12, 0.03), m.cloth));
    g.add(mesh(sheet((u, v) => { const a = at(u); return [a, y1 + 0.24 - v * 0.3, reach(b, a, y1, 0.13 + (1 - v) * 0.13)]; }, 40, 3, 0.05), m.cloth));
    for (const s of [-1, 1]) { const a = s * 97 * RAD; const r = reach(b, a, y1, 0.14); g.add(mesh(new SphereGeometry(0.12, 14, 10).scale(1, 1, 0.5).rotateY(a).translate(Math.sin(a) * r, y1, Math.cos(a) * r), m.gold)); }
    return g;
  },
};

/* ——— Something to carry, in the hand on the left of the picture ——— */
const HANDS = {
  sign(m) {
    const g = new Group();
    g.add(mesh(new CylinderGeometry(0.045, 0.045, 1.5, 10).translate(0, 0.5, 0), m.handle), mesh(new RoundedBoxGeometry(1.24, 0.86, 0.08, 3, 0.035).translate(0, 1.5, 0), m.card), mesh(new RoundedBoxGeometry(1.34, 0.96, 0.05, 3, 0.02).translate(0, 1.5, -0.03), m.strap));
    return g;
  },
  bag(m) {
    const g = new Group(); const s = new RoundedBoxGeometry(0.8, 0.72, 0.34, 3, 0.03); const p = s.attributes.position; for (let i = 0; i < p.count; i += 1) { const t = clamp(p.getY(i) / 0.72 + 0.5); p.setX(i, p.getX(i) * mix(0.94, 1.04, t)); } s.computeVertexNormals();
    g.add(mesh(s.translate(0, -0.64, 0), m.card));
    for (const z of [-0.13, 0.13]) g.add(mesh(new TorusGeometry(0.2, 0.025, 7, 18, Math.PI).scale(1, 1.5, 1).translate(0, -0.3, z), m.strap));
    return g;
  },
  wrench(m) {
    const g = new Group();
    g.add(mesh(new RoundedBoxGeometry(0.17, 1.24, 0.1, 3, 0.04).translate(0, 0.42, 0), m.steel));
    g.add(mesh(new TorusGeometry(0.24, 0.1, 8, 26, Math.PI * 1.5).rotateZ(Math.PI * 0.75).translate(0, 1.22, 0), m.steel), mesh(new TorusGeometry(0.13, 0.065, 8, 20).translate(0, -0.24, 0), m.steel), mesh(new RoundedBoxGeometry(0.19, 0.52, 0.12, 3, 0.04).translate(0, 0.14, 0), m.cloth));
    return g;
  },
};

/** Where the logo goes on each thing that has room for one: [up, how wide at most, how high at most]. */
const SPOTS = { cap: [0.36, 0.74, 0.4], hard: [0.33, 0.68, 0.36], beanie: [0.17, 0.6, 0.24], chef: [0.22, 0.7, 0.3], sign: [1.5, 1.04, 0.66], bag: [-0.66, 0.58, 0.44] };

/** A logo lying on something round, or flat if there is nothing to wrap around. */
function patch(aspect, [y, w, h], out, m) {
  const W = Math.min(w, h * aspect); const H = W / aspect;
  const g = new PlaneGeometry(W, H, out ? 16 : 1, out ? 6 : 1); const p = g.attributes.position;
  if (out) for (let i = 0; i < p.count; i += 1) { const Y = y + p.getY(i); const a = p.getX(i) / Math.max(0.3, out(0, y)); const q = Math.max(0.05, out(a, Y)); p.setXYZ(i, Math.sin(a) * q, Y, Math.cos(a) * q); }
  g.computeVertexNormals();
  const o = new Mesh(g, m); o.receiveShadow = true; o.renderOrder = 2;
  return o;
}

const RACK = { hat: HATS, eyes: GLASSES, outfit: OUTFITS, hand: HANDS };
/** Makes a piece to size. @returns {Group | null} */
export function sew(slot, item, { b, m, eyes }) {
  const make = RACK[slot] && RACK[slot][item];
  return make ? fuse(make(m, b, eyes)) : null;
}
/** The logo, on whatever it is wearing or carrying, or on itself. @returns {{ hat?: Mesh, hand?: Mesh, body?: Mesh }} */
export function brand({ b, m, on, aspect }) {
  const out = {};
  if (SPOTS[on.hat]) { const c = crownOf[on.hat]; out.hat = patch(aspect, SPOTS[on.hat], (a, y) => c(y) + 0.02 + (on.hat === 'hard' ? 0.03 : 0), m); }
  if (SPOTS[on.hand]) { out.hand = patch(aspect, SPOTS[on.hand], null, m); out.hand.position.set(0, SPOTS[on.hand][0], on.hand === 'sign' ? 0.046 : 0.177); }
  const low = on.outfit === 'apron';
  const spot = low ? [b.low - 0.36, 0.86, 0.4] : b.logo;
  if (spot && !(on.outfit === 'bow' && spot[0] < b.low) && !(on.outfit === 'belt' && spot[0] < b.low)) out.body = patch(aspect, spot, (a, y) => reach(b, a, y, low ? 0.1 + (b.low - y) * 0.09 : 0.022 + (b.puffy || 0)), m);
  return out;
}
