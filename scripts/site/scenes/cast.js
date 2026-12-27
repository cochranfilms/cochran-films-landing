/**
 * The sample characters on /characters. Flare is made of movie gear; each of these is made of what one kind of business
 * works with: a to-go cup, a kettlebell, a flower pot, a paint can, a cupcake, a little house. They share one set of arms,
 * legs and one face, so they all move alike, and none of them shares a part or a proportion with Flare.
 * One unit is one of Flare's units. He is about five tall, and these come up to his brows.
 */
import {
  BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, DoubleSide, DynamicDrawUsage, ExtrudeGeometry, Group, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, PlaneGeometry, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { brand, sew } from './closet.js';
import { fuse, grit, paint, put, weld } from './kit.js';
import { clamp, dice, mix, smooth } from './mark.js';

const TAU = Math.PI * 2;
/** How far the body sits off the floor. */
const HIP = 0.62;
export const KINDS = ['coffee', 'gym', 'garden', 'paint', 'bakery', 'home'];
/** What they answer to, until someone names them something better. */
export const NAMES = { coffee: 'Perk', gym: 'Clank', garden: 'Sprout', paint: 'Dab', bakery: 'Swirl', home: 'Shingle' };
export const COLORS = { red: '#e23a2e', orange: '#f47a1c', green: '#2f9e5b', teal: '#12a5a0', blue: '#2f6fe0', purple: '#8650d8', pink: '#ef5f97' };

const lathe = (pts, n = 48) => new LatheGeometry(pts.map(([x, y]) => new Vector2(x, y)), n);
/** A line of points with its corners rounded off, for turning on a lathe. */
function soft(pts, r = 0.07, n = 4) {
  const out = [pts[0]];
  for (let i = 1; i < pts.length - 1; i += 1) {
    const [a, b, c] = [pts[i - 1], pts[i], pts[i + 1]].map(([x, y]) => new Vector2(x, y));
    const ab = a.clone().sub(b); const cb = c.clone().sub(b);
    const k = Math.min(r, ab.length() / 2.1, cb.length() / 2.1);
    const s = b.clone().add(ab.setLength(k)); const e = b.clone().add(cb.setLength(k));
    for (let j = 0; j <= n; j += 1) { const t = j / n; out.push([(1 - t) ** 2 * s.x + 2 * t * (1 - t) * b.x + t * t * e.x, (1 - t) ** 2 * s.y + 2 * t * (1 - t) * b.y + t * t * e.y]); }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** An arm or a leg: a soft tube from one spot to another that bends through a third. */
class Limb {
  constructor(r0, r1, material, rings = 12, sides = 12) {
    this.r0 = r0; this.r1 = r1; this.rings = rings; this.sides = sides;
    const g = new BufferGeometry();
    const n = (rings + 1) * (sides + 1);
    this.pos = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    this.nor = new BufferAttribute(new Float32Array(n * 3), 3).setUsage(DynamicDrawUsage);
    const uv = new Float32Array(n * 2);
    const idx = [];
    for (let i = 0; i <= rings; i += 1) for (let j = 0; j <= sides; j += 1) { const k = i * (sides + 1) + j; uv[k * 2] = j / sides; uv[k * 2 + 1] = i / rings; if (i < rings && j < sides) idx.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    g.setAttribute('position', this.pos);
    g.setAttribute('normal', this.nor);
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.mesh = new Mesh(g, material);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.end = new Vector3();
  }

  set(a, b, c) {
    const T = Limb.T; const N = Limb.N; const B = Limb.B; const P = Limb.P;
    const { rings, sides, pos, nor } = this;
    N.set(0, 0, 1);
    for (let i = 0; i <= rings; i += 1) {
      const t = i / rings; const u = 1 - t;
      P.set(u * u * a.x + 2 * u * t * b.x + t * t * c.x, u * u * a.y + 2 * u * t * b.y + t * t * c.y, u * u * a.z + 2 * u * t * b.z + t * t * c.z);
      T.set(2 * u * (b.x - a.x) + 2 * t * (c.x - b.x), 2 * u * (b.y - a.y) + 2 * t * (c.y - b.y), 2 * u * (b.z - a.z) + 2 * t * (c.z - b.z)).normalize();
      N.addScaledVector(T, -N.dot(T)); if (N.lengthSq() < 1e-4) N.set(1, 0, 0).addScaledVector(T, -T.x); N.normalize();
      B.crossVectors(T, N);
      const r = mix(this.r0, this.r1, t);
      for (let j = 0; j <= sides; j += 1) {
        const q = (j / sides) * TAU; const cs = Math.cos(q); const sn = Math.sin(q); const k = i * (sides + 1) + j;
        const x = N.x * cs + B.x * sn; const y = N.y * cs + B.y * sn; const z = N.z * cs + B.z * sn;
        nor.setXYZ(k, x, y, z); pos.setXYZ(k, P.x + x * r, P.y + y * r, P.z + z * r);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
    this.end.copy(T);
  }
}
Limb.T = new Vector3(); Limb.N = new Vector3(); Limb.B = new Vector3(); Limb.P = new Vector3();

/** A leaf with a fold down the middle and a curl at the tip. */
function leaf(len, wide, curl) {
  const g = new PlaneGeometry(1, 1, 6, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i += 1) {
    const u = p.getX(i) * 2; const t = p.getY(i) + 0.5;
    const w = Math.sin(Math.PI * Math.pow(t, 0.72)) * wide * 0.5;
    const a = curl * t * t;
    p.setXYZ(i, u * w, len * t * Math.cos(a * 0.6), len * t * Math.sin(a * 0.6) + Math.abs(u) * w * 0.42);
  }
  g.computeVertexNormals();
  return g;
}

/** The grain on everything they are made of. Drawn once, however many of them there are. */
let grain = null;
const grains = () => { if (!grain) { const next = dice(5); grain = { fine: grit(next, 0.5, [5, 5]), rough: grit(next, 0.9, [4, 4]), eyes: eyePicture('#7a4320'), blank: paint(4, 4, () => {}) }; } return grain; };

/**
 * Everything they are made of. Whatever takes the visitor's color is in `dye`, and their clothes take a color of their own.
 * light: no lacquer on the shiny parts, which a phone would pay for and nobody would see at that size.
 */
function stuff(light) {
  const { fine, rough, eyes, blank } = grains();
  const std = (o, bump = 0, map = rough) => new MeshStandardMaterial({ ...o, bumpMap: map, bumpScale: bump });
  const gloss = (o, bump = 0) => { const { clearcoat, clearcoatRoughness, ...rest } = o; return light ? std({ ...rest, roughness: rest.roughness * 0.8 }, bump) : new MeshPhysicalMaterial({ ...rest, bumpMap: rough, bumpScale: bump, clearcoat, clearcoatRoughness: clearcoatRoughness ?? 0.1 }); };
  const m = {
    paper: std({ color: '#f6efe2', roughness: 0.78 }, 0.35, fine),
    sleeve: std({ color: '#fff', roughness: 0.86 }, 0.7),
    lid: gloss({ color: '#2a221c', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 }),
    foam: std({ color: '#fffaf0', roughness: 0.7 }),
    coat: gloss({ color: '#fff', roughness: 0.52, clearcoat: 0.3, clearcoatRoughness: 0.5 }, 0.5),
    steel: std({ color: '#d5d3ce', metalness: 0.95, roughness: 0.27 }),
    towel: std({ color: '#fbf6ec', roughness: 0.95 }, 1.4),
    clay: std({ color: '#c9683c', roughness: 0.86 }, 0.8),
    soil: std({ color: '#3a2417', roughness: 1 }, 3),
    leaf: std({ color: '#5aa843', roughness: 0.5, side: DoubleSide }),
    petal: std({ color: '#fff', roughness: 0.5 }),
    middle: std({ color: '#ffc233', roughness: 0.8 }, 2),
    wet: gloss({ color: '#fff', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }),
    label: std({ color: '#fbf7ee', roughness: 0.6 }),
    wood: std({ color: '#c98a4b', roughness: 0.6 }, 0.4, fine),
    icing: gloss({ color: '#fff', roughness: 0.42, clearcoat: 0.22, clearcoatRoughness: 0.45 }),
    wrap: std({ color: '#fdf3e0', roughness: 0.72 }),
    cherry: gloss({ color: '#c8102e', roughness: 0.12, clearcoat: 1 }),
    sprinkle: std({ color: '#ffffff', roughness: 0.4, vertexColors: true }),
    wall: std({ color: '#fbf3e3', roughness: 0.8 }),
    roof: std({ color: '#fff', roughness: 0.74 }),
    brick: std({ color: '#b9573c', roughness: 0.9 }, 1.4),
    trim: std({ color: '#ffffff', roughness: 0.55 }),
    pane: std({ color: '#ffd98a', roughness: 0.15, emissive: '#ffb53a', emissiveIntensity: 0.55 }),
    glove: std({ color: '#fdf8ee', roughness: 0.82 }, 0.5, fine),
    cuff: std({ color: '#fff', roughness: 0.7 }),
    limb: std({ color: '#2b2622', roughness: 0.75 }),
    shoe: gloss({ color: '#fff', roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4 }),
    sole: std({ color: '#fbf6ec', roughness: 0.7 }),
    white: new MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, map: eyes }),
    brow: std({ color: '#2a1c14', roughness: 0.85 }),
    skin: std({ color: '#f6efe2', roughness: 0.7 }),
    // Their clothes. cloth, strap and shell take the color picked for them.
    cloth: std({ color: '#1f1c19', roughness: 0.86, side: DoubleSide }, 0.8),
    strap: std({ color: '#fff', roughness: 0.8 }, 0.6),
    shell: gloss({ color: '#fff', roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    ink: std({ color: '#1b1815', roughness: 0.4 }),
    shade: gloss({ color: '#1a1613', roughness: 0.1, metalness: 0.5, envMapIntensity: 2.4, clearcoat: 1 }),
    linen: std({ color: '#fffdf8', roughness: 0.88 }, 0.6),
    gold: std({ color: '#ffbe45', roughness: 0.3, metalness: 0.45, envMapIntensity: 1.6 }),
    gem: gloss({ color: '#fff', roughness: 0.1, clearcoat: 1 }),
    leather: std({ color: '#8a5228', roughness: 0.66 }, 1),
    handle: std({ color: '#c98a4b', roughness: 0.6 }, 0.4, fine),
    card: std({ color: '#fffdf8', roughness: 0.62 }, 0.2, fine),
    words: new MeshStandardMaterial({ map: blank, color: '#fff', roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
    logo: new MeshStandardMaterial({ map: blank, color: '#fff', roughness: 0.6, transparent: true, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }),
  };
  /** Which surfaces take the color, and how much lighter or darker. */
  const dye = { sleeve: 0, coat: 0, petal: 0.06, wet: 0, icing: 0.16, roof: -0.02, cuff: 0, shoe: 0, gem: 0 };
  return { m, dye };
}
/** Stand-ins while a body is put together: only their names matter. Each character then gets it in stuff of its own. */
const named = new Proxy({}, { get(all, k) { if (!all[k]) { all[k] = new MeshBasicMaterial(); all[k].name = String(k); } return all[k]; } });

const mesh = (geo, mat, shade = true) => { const o = new Mesh(geo, mat); o.castShadow = shade; o.receiveShadow = true; return o; };

/**
 * Each body says how wide it is at a height (so the face can wrap around it), where the arms come out and where the face is.
 * r(y): the radius. flat: the front is a wall, this far forward, and box says how wide and deep it is.
 * low: where the front is free again, under the mouth. hat: where one sits, and how big. bare: what makes room for it.
 * logo: where theirs goes, how wide and high it can be and how far out. mark: what was there before.
 */
const BODIES = {
  coffee({ m }) {
    const g = new Group();
    const cup = soft([[0, 0], [0.9, 0], [1.24, 2.62], [1.31, 2.62], [1.31, 2.72], [0, 2.72]], 0.05);
    g.add(mesh(lathe(cup), m.paper));
    // The sleeve is corrugated: fine ribs all the way round
    const ribs = lathe([[0.95, 0.24], [0.985, 0.24], [1.082, 0.98], [1.045, 0.98]], 120);
    const p = ribs.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const a = Math.atan2(p.getX(i), p.getZ(i)); const r = Math.hypot(p.getX(i), p.getZ(i)); const k = 1 + Math.sin(a * 40) * 0.006; p.setX(i, Math.sin(a) * r * k); p.setZ(i, Math.cos(a) * r * k); }
    ribs.computeVertexNormals();
    g.add(mesh(ribs, m.sleeve));
    g.add(mesh(lathe(soft([[1.2, 2.64], [1.4, 2.64], [1.4, 2.82], [1.3, 2.88], [1.24, 3.04], [1.12, 3.08], [1.06, 3.0], [0, 2.98]], 0.05)), m.lid));
    g.add(mesh(weld([put(new CapsuleGeometry(0.07, 0.22, 4, 10), 0, 3.0, 0.84, 0, 0, Math.PI / 2)]), m.steel, false));
    // A bean on the sleeve
    const bean = new Group(); bean.name = 'mark';
    bean.add(mesh(new SphereGeometry(0.19, 20, 16).scale(0.76, 1, 0.42), m.lid));
    const line = new CatmullRomCurve3([new Vector3(0.02, 0.18, 0.045), new Vector3(-0.045, 0.06, 0.085), new Vector3(0.045, -0.06, 0.085), new Vector3(-0.02, -0.18, 0.045)]);
    bean.add(mesh(new TubeGeometry(line, 18, 0.014, 6), m.paper, false));
    bean.position.set(0, 0.6, 1.03); bean.rotation.set(-0.15, 0, 0.42);
    g.add(bean);
    // Steam that curls into a quiff
    const curl = (pts, r) => { const c = new CatmullRomCurve3(pts.map((q) => new Vector3(...q))); const t = new TubeGeometry(c, 30, r, 10); const a = t.attributes.position; const v = new Vector3(); for (let i = 0; i <= 30; i += 1) { const k = Math.sin(Math.PI * Math.min(1, 0.16 + (i / 30) * 0.84)) ** 0.7; c.getPointAt(i / 30, v); for (let j = 0; j <= 10; j += 1) { const n = i * 11 + j; a.setXYZ(n, v.x + (a.getX(n) - v.x) * k, v.y + (a.getY(n) - v.y) * k, v.z + (a.getZ(n) - v.z) * k); } } t.computeVertexNormals(); return t; };
    const top = new Group();
    top.position.set(0, 3.0, 0.1); top.scale.setScalar(0.86);
    top.add(mesh(curl([[0.1, -0.12, 0], [-0.16, 0.2, 0.04], [0.14, 0.5, 0.06], [0.42, 0.78, 0.04], [0.32, 1.04, 0], [0.08, 0.98, 0.02], [0.16, 0.82, 0.04]], 0.15), m.foam), mesh(curl([[-0.3, -0.12, -0.06], [-0.5, 0.14, -0.02], [-0.3, 0.38, 0], [-0.42, 0.62, 0.02], [-0.6, 0.6, 0.02]], 0.1), m.foam));
    g.add(top);
    return { g, top, bare: top, sway: 0.5, r: (y) => mix(0.9, 1.24, clamp(y / 2.62)), low: 1.14, hat: [0, 3.06, 0, 1.04], logo: [0.6, 0.98, 0.6, 0.07], arm: 1.3, face: 1.96, brow: 0.49, eyes: 0.4, lid: 'dye', high: 3.1 };
  },

  gym({ m }) {
    const g = new Group();
    const R = 1.3; const cy = 1.24;
    const ball = [];
    for (let i = 0; i <= 26; i += 1) { const a = -Math.PI / 2 + (i / 26) * Math.PI; ball.push([Math.cos(a) * R, Math.max(0.03, cy + Math.sin(a) * R)]); }
    ball.unshift([0, 0]);
    g.add(mesh(lathe(ball), m.coat));
    const c = new CatmullRomCurve3([[-0.66, 2.1, 0], [-0.86, 2.62, 0], [-0.78, 3.06, 0], [-0.4, 3.26, 0], [0.4, 3.26, 0], [0.78, 3.06, 0], [0.86, 2.62, 0], [0.66, 2.1, 0]].map((q) => new Vector3(...q)), false, 'catmullrom', 0.6);
    g.add(mesh(new TubeGeometry(c, 40, 0.2, 12), m.steel));
    // A sweatband, with two stripes in the color
    const at = (y) => Math.sqrt(Math.max(0, R * R - (y - cy) ** 2));
    const ring = (y0, y1, out) => { const q = []; for (let i = 0; i <= 6; i += 1) { const y = mix(y0, y1, i / 6); q.push([at(y) + out * Math.sin((Math.PI * (i + 0.6)) / 7.2) ** 0.5, y]); } return lathe(q); };
    g.add(mesh(ring(1.93, 2.24, 0.075), m.towel), mesh(ring(2.02, 2.07, 0.088), m.cuff, false), mesh(ring(2.11, 2.16, 0.088), m.cuff, false));
    return { g, r: (y) => at(y), low: 0.54, hat: [0, 3.36, 0, 0.72], logo: [0.36, 0.86, 0.36, 0.02], arm: 1.2, face: 1.36, eyes: 0.44, lid: 'dye', high: 3.4 };
  },

  garden({ m, next }) {
    const g = new Group();
    g.add(mesh(lathe(soft([[0, 0], [0.86, 0], [1.16, 1.86], [1.36, 1.86], [1.4, 2.42], [1.26, 2.42], [1.22, 2.22], [0, 2.22]], 0.07)), m.clay));
    const dirt = new SphereGeometry(1.22, 30, 9, 0, TAU, 0, Math.PI / 2).scale(1, 0.2, 1);
    const p = dirt.attributes.position;
    for (let i = 0; i < p.count; i += 1) p.setY(i, p.getY(i) + (next() - 0.5) * 0.05);
    dirt.computeVertexNormals();
    g.add(mesh(put(dirt, 0, 2.2, 0), m.soil));
    const top = new Group();
    top.position.set(0, 2.36, 0);
    const leaves = []; const front = [];
    for (let i = 0; i < 9; i += 1) { const a = i * 2.4 + 0.5; const l = leaf(1.0 + (i % 3) * 0.16, 0.42, 1.15 + (i % 2) * 0.3); l.rotateX(0.5 + (i % 3) * 0.16); l.rotateY(a); (Math.cos(a) > 0.25 ? front : leaves).push(put(l, Math.sin(a) * 0.12, -0.05, Math.cos(a) * 0.12)); }
    top.add(mesh(weld(leaves), m.leaf));
    const bare = new Group(); top.add(bare); bare.add(mesh(weld(front), m.leaf));
    const stalk = new CatmullRomCurve3([new Vector3(0, -0.1, 0), new Vector3(0.06, 0.36, 0.05), new Vector3(0.02, 0.86, 0.14)]);
    bare.add(mesh(new TubeGeometry(stalk, 12, 0.05, 7), m.leaf));
    const bloom = new Group();
    const petals = [];
    for (let i = 0; i < 8; i += 1) { const q = new SphereGeometry(0.2, 12, 8).scale(0.82, 1.35, 0.3); q.translate(0, 0.34, 0); q.rotateX(0.2); q.rotateZ((i / 8) * TAU); petals.push(q); }
    bloom.add(mesh(weld(petals), m.petal), mesh(put(new SphereGeometry(0.2, 18, 14).scale(1, 1, 0.62), 0, 0, 0.06), m.middle));
    bloom.position.set(0.02, 0.94, 0.18); bloom.rotation.x = -0.14; bloom.scale.setScalar(1.06);
    bare.add(bloom);
    g.add(top);
    return { g, top, bare, sway: 1, r: (y) => mix(0.86, 1.16, clamp(y / 1.86)), low: 0.32, hat: [0, 2.42, 0, 0.94], logo: [2.15, 1.3, 0.42, 0.25], arm: 1.3, face: 1.1, eyes: 0.4, lid: '#b85c33', high: 3.5 };
  },

  paint({ m, next }) {
    const g = new Group();
    g.add(mesh(lathe(soft([[0, 0.05], [1.14, 0.05], [1.14, 2.4], [0, 2.4]], 0.03)), m.label));
    const hoop = (y) => put(new TorusGeometry(1.17, 0.055, 8, 48), 0, y, 0, Math.PI / 2);
    g.add(mesh(weld([hoop(0.06), hoop(2.4), lathe([[1.17, 2.36], [1.17, 2.46], [1.02, 2.46], [1.02, 2.3]])]), m.steel));
    // Paint over the rim: how far it has run, all the way round
    const runs = [];
    for (let i = 0; i < 15; i += 1) runs.push([(i / 15) * TAU + (next() - 0.5) * 0.2, 0.1 + next() * 0.09, 0.14 + next() ** 1.6 * 0.62]);
    // None of it in his eyes
    const len = (a) => { let d = 0.16; for (const [c, w, l] of runs) { let q = Math.abs(a - c); q = Math.min(q, TAU - q); const front = Math.min(c, TAU - c); d += (front < 0.75 ? Math.min(l, 0.2) : l) * Math.exp(-((q / w) ** 2) * 1.4); } return Math.min(1.1, d); };
    const drip = new PlaneGeometry(1, 1, 160, 12);
    const p = drip.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      const a = (p.getX(i) + 0.5) * TAU; const t = 0.5 - p.getY(i);
      const L = len(a); const thick = 0.05 + 0.055 * smooth(0.35, 0.9, t) * clamp(L);
      const over = clamp(t / 0.16); const down = clamp((t - 0.16) / 0.84);
      const edge = Math.sqrt(Math.max(0, 1 - Math.max(0, (down - 0.86) / 0.14) ** 2));
      const r = over < 1 ? mix(1.0, 1.2, Math.sin(over * Math.PI * 0.5)) : 1.145 + thick * edge + 0.03 * (1 - down);
      p.setXYZ(i, Math.sin(a) * r, over < 1 ? 2.44 + Math.sin(over * Math.PI) * 0.06 : 2.44 - down * L, Math.cos(a) * r);
    }
    drip.computeVertexNormals();
    // The seam at the back lines up
    const N = drip.attributes.normal;
    for (let j = 0; j <= 12; j += 1) { const a = j * 161; const b = a + 160; for (const f of ['X', 'Y', 'Z']) { const q = (N[`get${f}`](a) + N[`get${f}`](b)) / 2; N[`set${f}`](a, q); N[`set${f}`](b, q); } }
    g.add(mesh(drip, m.wet), mesh(put(new CylinderGeometry(1.04, 1.04, 0.02, 48), 0, 2.42, 0), m.wet));
    const ears = weld([put(new CylinderGeometry(0.13, 0.13, 0.1, 20), 1.18, 1.94, 0, 0, 0, Math.PI / 2), put(new CylinderGeometry(0.13, 0.13, 0.1, 20), -1.18, 1.94, 0, 0, 0, Math.PI / 2)]);
    const wire = new CatmullRomCurve3([[1.24, 1.94, 0], [1.42, 2.6, -0.42], [0.96, 3.16, -0.74], [0, 3.36, -0.84], [-0.96, 3.16, -0.74], [-1.42, 2.6, -0.42], [-1.24, 1.94, 0]].map((q) => new Vector3(...q)));
    const bare = new Group(); g.add(mesh(ears, m.steel), bare); bare.add(mesh(new TubeGeometry(wire, 40, 0.032, 6), m.steel));
    // A brush standing in the paint
    const top = new Group();
    top.position.set(0.42, 2.4, 0.1); top.rotation.z = -0.3;
    top.add(mesh(put(new RoundedBoxGeometry(0.16, 0.86, 0.12, 3, 0.05), 0, -0.02, 0), m.wood), mesh(put(new RoundedBoxGeometry(0.46, 0.24, 0.18, 3, 0.03), 0, 0.46, 0), m.steel));
    const hair = new RoundedBoxGeometry(0.42, 0.5, 0.15, 4, 0.06); const h = hair.attributes.position;
    for (let i = 0; i < h.count; i += 1) { const t = h.getY(i) + 0.25; h.setX(i, h.getX(i) * (1 + t * 0.35) + t * t * 0.3); h.setY(i, h.getY(i) + Math.sin(h.getX(i) * 26) * 0.02 * t); }
    hair.computeVertexNormals();
    top.add(mesh(put(hair, 0, 0.78, 0), m.wet));
    bare.add(top);
    return { g, top, bare, sway: 0.35, slack: 0.06, r: () => 1.145, low: 0.48, hat: [0, 2.44, 0, 1.12], logo: [0.31, 0.95, 0.38, 0.02], arm: 1.12, face: 1.26, eyes: 0.4, lid: 'dye', high: 3.3 };
  },

  bakery({ m, next }) {
    const g = new Group();
    const cup = lathe([[0, 0], [0.92, 0], [0.94, 0.05], [1.24, 1.66], [1.27, 1.7], [1.2, 1.66]], 160);
    const p = cup.attributes.position;
    for (let i = 0; i < p.count; i += 1) { const y = p.getY(i); const r = Math.hypot(p.getX(i), p.getZ(i)); if (r < 0.5) continue; const a = Math.atan2(p.getX(i), p.getZ(i)); const k = r * (1 + Math.sin(a * 32) * 0.022 * smooth(0.02, 0.5, y)); p.setX(i, Math.sin(a) * k); p.setZ(i, Math.cos(a) * k); }
    cup.computeVertexNormals();
    g.add(mesh(cup, m.wrap));
    // Frosting, piped round and round to a point
    const swirl = new PlaneGeometry(1, 1, 88, 46);
    const q = swirl.attributes.position;
    for (let i = 0; i < q.count; i += 1) {
      const a = (q.getX(i) + 0.5) * TAU; const t = q.getY(i) + 0.5;
      const turn = t * 3.4 + a / TAU;
      const bump = Math.abs(Math.sin(turn * Math.PI)) ** 0.62;
      const env = 1.38 * Math.pow(1 - t, 0.62) * (0.82 + 0.18 * smooth(0, 0.08, t));
      const r = env * (0.8 + 0.24 * bump);
      q.setXYZ(i, Math.sin(a) * r + Math.max(0, t - 0.86) * 0.9, 1.56 + t * 1.52 + bump * 0.06, Math.cos(a) * r);
    }
    swirl.computeVertexNormals();
    const top = new Group();
    top.add(mesh(swirl, m.icing));
    const tone = ['#ffffff', '#ffd23f', '#3ec1d3', '#ff7bac', '#7bd389'].map((k) => new Color(k)); const bits = []; const paints = [];
    for (let i = 0; i < 46; i += 1) { const t = 0.05 + next() * 0.66; const a = next() * TAU; const turn = t * 3.4 + a / TAU; const bump = Math.abs(Math.sin(turn * Math.PI)) ** 0.62; const r = 1.38 * Math.pow(1 - t, 0.62) * (0.82 + 0.18 * smooth(0, 0.08, t)) * (0.8 + 0.24 * bump) + 0.012; const b = put(new CapsuleGeometry(0.03, 0.12, 2, 6), Math.sin(a) * r, 1.56 + t * 1.52 + bump * 0.06, Math.cos(a) * r, next() * 3, a, next() * 3); b.deleteAttribute('uv'); bits.push(b); for (let k = b.index.count; k; k -= 1) paints.push(...tone[i % 5].toArray()); }
    const sprinkles = mesh(weld(bits), m.sprinkle, false); sprinkles.geometry.setAttribute('color', new BufferAttribute(new Float32Array(paints), 3)); sprinkles.name = 'bits'; top.add(sprinkles);
    const bare = new Group(); top.add(bare);
    const cherry = mesh(put(new SphereGeometry(0.24, 18, 14), 0.1, 3.14, 0), m.cherry);
    const stem = mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0.1, 3.34, 0), new Vector3(0.14, 3.56, 0), new Vector3(0.32, 3.72, 0.02)]), 12, 0.022, 6), m.leaf);
    bare.add(cherry, stem);
    g.add(top);
    return { g, top, bare, sway: 0.22, r: (y) => mix(0.95, 1.25, clamp(y / 1.66)), low: 0.16, hat: [0.03, 2.62, 0, 0.7], logo: [0.1, 0.66, 0.25, 0.06], arm: 0.98, face: 0.92, out: 0.07, brow: 0.49, eyes: 0.4, lid: 'dye', high: 3.5 };
  },

  home({ m }) {
    const g = new Group();
    const W = 2.3; const D = 1.8; const H = 1.96;
    // Clapboard walls
    const boards = [new RoundedBoxGeometry(W, H, D, 3, 0.05).translate(0, H / 2, 0)];
    for (let i = 0; i < 9; i += 1) boards.push(new RoundedBoxGeometry(W + 0.035, 0.05, D + 0.035, 1, 0.02).translate(0, 0.12 + i * 0.215, 0));
    g.add(mesh(weld(boards), m.wall));
    const tri = new Shape([new Vector2(-W / 2, 0), new Vector2(W / 2, 0), new Vector2(0, 1.02)]);
    g.add(mesh(new ExtrudeGeometry(tri, { depth: D, bevelEnabled: false }).translate(0, H - 0.02, -D / 2), m.wall));
    // Shingles in rows, each a little proud of the one above
    const slope = Math.atan2(1.02, W / 2); const L = Math.hypot(1.02, W / 2) + 0.34;
    const rows = [];
    for (const s of [-1, 1]) for (let i = 0; i < 6; i += 1) for (let j = 0; j < 8; j += 1) {
      const b = new RoundedBoxGeometry(0.33, 0.075, (D + 0.34) / 8 - 0.018, 1, 0.022);
      b.rotateZ(-0.07); b.translate((i + 0.5) * (L / 6), 0.03 + (i % 2) * 0.002, -(D + 0.34) / 2 + (j + 0.5) * ((D + 0.34) / 8));
      b.rotateZ(-slope); if (s < 0) b.rotateY(Math.PI);
      rows.push(b.translate(0, H + 1.05, 0));
    }
    rows.push(new CylinderGeometry(0.075, 0.075, D + 0.36, 14).rotateX(Math.PI / 2).translate(0, H + 1.09, 0));
    const top = new Group();
    top.add(mesh(weld(rows), m.roof));
    top.add(mesh(weld([new RoundedBoxGeometry(0.4, 0.92, 0.4, 2, 0.03).translate(0.62, H + 1.0, -0.3)]), m.brick), mesh(new RoundedBoxGeometry(0.5, 0.12, 0.5, 2, 0.03).translate(0.62, H + 1.48, -0.3), m.trim));
    // One round window up in the roof
    const eye = new Group(); eye.name = 'mark'; g.add(eye);
    eye.add(mesh(new TorusGeometry(0.2, 0.045, 8, 24).translate(0, H + 0.36, D / 2 + 0.02), m.trim), mesh(new CylinderGeometry(0.2, 0.2, 0.03, 28).rotateX(Math.PI / 2).translate(0, H + 0.36, D / 2 + 0.005), m.pane, false));
    const puffs = new Group(); puffs.name = 'puffs';
    for (let i = 0; i < 3; i += 1) puffs.add(mesh(new SphereGeometry(0.17, 12, 8), m.foam, false));
    g.add(puffs, top, mesh(weld([new RoundedBoxGeometry(0.12, H, 0.12, 2, 0.03).translate(-W / 2, H / 2, D / 2), new RoundedBoxGeometry(0.12, H, 0.12, 2, 0.03).translate(W / 2, H / 2, D / 2)]), m.trim));
    return { g, puffs, r: () => W / 2, flat: D / 2 + 0.02, box: [W / 2, D / 2], low: 0.42, hat: [-0.12, H + 0.97, 0.05, 0.72], logo: [H + 0.38, 0.86, 0.42, 0.03], arm: 1.1, face: 1.2, eyes: 0.42, lid: 'dye', high: 3.55, smoke: (g2, now) => g2.children.forEach((o, i) => { const t = (now * 0.34 + i / 3) % 1; o.position.set(0.62 + Math.sin(t * 5 + i) * 0.1 + t * 0.22, H + 1.56 + t * 0.9, -0.3); o.scale.setScalar(Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.6 + t * 0.7) + 0.001); }) };
  },
};

/** Each body is put together once, its still pieces joined, and every character that needs one gets the same shapes. */
const molds = {};
function mold(kind) {
  if (molds[kind]) return molds[kind];
  const b = BODIES[kind]({ m: named, next: dice(KINDS.indexOf(kind) * 7 + 5) });
  if (b.top) b.top.name = 'top';
  if (b.bare && b.bare !== b.top) b.bare.name = 'bare';
  const joints = new Set(); b.g.traverse((o) => { if (o.name) joints.add(o); });
  b.puffs?.children.forEach((o) => joints.add(o));
  fuse(b.g, joints);
  molds[kind] = b;
  return b;
}

/** The mouth and the blush, drawn on a patch that wraps around the front. open 0 to 1, smile -1 to 1. */
function mouthMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, toneMapped: false,
    uniforms: { open: { value: 0.4 }, smile: { value: 1 }, wide: { value: 0.32 }, tilt: { value: 0 }, blush: { value: new Color('#ff8a6b') }, pink: { value: 0.34 }, line: { value: new Color('#2a1512') } },
    vertexShader: 'varying vec2 vP; attribute vec2 flat2; void main(){ vP = flat2; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float open, smile, wide, tilt, pink; uniform vec3 blush, line;
      void main(){ vec2 p = vP; p.y -= tilt * p.x; float u = p.x / wide; float a = clamp(1. - u * u, 0., 1.); float px = max(fwidth(p.y), .0015);
        float dip = smile * wide * .5; float top = -a * dip * mix(1., .28, open); float low = top - sqrt(a) * open * wide * 1.15 - .0;
        float t = .034; float ends = smoothstep(wide + t * .6, wide + t * .6 - px * 1.5, abs(p.x));
        float inside = smoothstep(-px, px, top + t * .5 - p.y) * smoothstep(-px, px, p.y - low + t * .5) * ends;
        float hole = smoothstep(-px, px, top - t * .35 - p.y) * smoothstep(-px, px, p.y - low - t * .35) * step(.08, open);
        vec2 q = (p - vec2(0., low - wide * .02)) / vec2(wide * .62, wide * .46); float tongue = smoothstep(1.06, .94, length(q));
        float teeth = smoothstep(px, -px, abs(p.y - top + wide * .1) - wide * .1) * smoothstep(wide * .7, wide * .66, abs(p.x)) * smoothstep(.3, .5, open);
        vec3 c = mix(line, vec3(.36, .06, .07), hole); c = mix(c, vec3(.93, .35, .36), hole * tongue); c = mix(c, vec3(1., .98, .93), hole * teeth);
        float b = 0.; for (int i = 0; i < 2; i++) { vec2 e = (vP - vec2(i == 0 ? -.72 : .72, .1)) / vec2(.2, .13); b += exp(-dot(e, e) * 1.3); }
        float k = max(inside, b * pink); gl_FragColor = vec4(mix(blush, c, inside / max(k, .001) * step(.001, inside)), k);
        gl_FragColor = linearToOutputTexel(gl_FragColor); }`,
  });
}

const eyePicture = (hue) => paint(256, 256, (g) => {
  g.fillStyle = '#fffdf8'; g.fillRect(0, 0, 256, 256);
  g.save(); g.translate(64, 128); g.scale(0.5, 1); // the front of the ball is a quarter of the way across
  const c = g.createRadialGradient(0, 0, 8, 0, 0, 42); c.addColorStop(0, '#0c0706'); c.addColorStop(0.55, '#0c0706'); c.addColorStop(0.62, hue); c.addColorStop(0.9, hue); c.addColorStop(1, '#1c0f0a');
  g.fillStyle = c; g.beginPath(); g.arc(0, 0, 42, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(-13, -15, 9, 0, TAU); g.fill(); g.beginPath(); g.arc(12, 13, 4.4, 0, TAU); g.fill();
  g.restore();
});

/* ——— How they stand. Hands are where they are from the shoulder: out, up, forward. ——— */
const P = (o) => ({ y: 0, lx: 0, lz: 0, ry: 0, sq: 0, L: [0.5, -0.86, 0.3], R: [0.5, -0.86, 0.3], bl: 0, br: 0, bh: 0, open: 0.12, smile: 1, lids: 0, fl: 0, fr: 0, ...o });
const MOVES = {
  idle: (t, k) => P({ sq: Math.sin(t * 2.2 * k.beat) * 0.018, lz: Math.sin(t * 1.1 * k.beat) * 0.02 * k.bounce, L: [0.5, -0.86 + Math.sin(t * 2.2) * 0.03, 0.34], R: [0.5, -0.86 + Math.sin(t * 2.2 + 0.6) * 0.03, 0.34] }),
  hips: (t, k) => P({ sq: Math.sin(t * 2 * k.beat) * 0.014, lz: 0.03, L: [0.4, -0.72, 0.3], R: [0.4, -0.72, 0.3], bl: -0.12, br: 0.26, bh: 0.02, smile: 0.8 }),
  wave: (t, k) => P({ lz: 0.07 + Math.sin(t * 9) * 0.02, ry: -0.1, sq: Math.sin(t * 9) * 0.012 * k.bounce, R: [0.92 + Math.sin(t * 9) * 0.22, 0.86, 0.42], L: [0.5, -0.8, 0.3], open: 0.66, bh: 0.08, fr: 1 }),
  cheer: (t, k) => { const b = Math.abs(Math.sin(t * 6)); return P({ y: b * 0.42 * k.bounce, sq: (0.5 - b) * -0.1, L: [0.76, 1.0 + b * 0.12, 0.3], R: [0.76, 1.0 + b * 0.12, 0.3], open: 0.92, bh: 0.12, fl: 1, fr: 1, lz: Math.sin(t * 3) * 0.06 }); },
  present: (t) => P({ ry: 0.22, lz: -0.05, L: [0.44, -0.8, 0.3], R: [1.04, 0.1 + Math.sin(t * 2) * 0.04, 0.52], open: 0.4, bh: 0.06, fr: 1 }),
  dance: (t, k) => { const s = Math.sin(t * 5.2); return P({ lz: s * 0.13 * k.bounce, y: Math.abs(Math.cos(t * 5.2)) * 0.1, sq: Math.abs(s) * -0.05, ry: s * 0.16, L: [0.62, -0.1 + s * 0.42, 0.5], R: [0.62, -0.1 - s * 0.42, 0.5], open: 0.5, bh: 0.06 }); },
  shy: (t) => P({ lx: 0.06, lz: 0.05, ry: 0.24, L: [-0.4, -0.86 + Math.sin(t * 7) * 0.03, 1.1], R: [-0.4, -0.86 - Math.sin(t * 7) * 0.03, 1.1], open: 0, smile: 0.6, bh: 0.1, bl: 0.2, br: 0.2 }),
  chill: (t) => P({ lz: Math.sin(t * 0.9) * 0.05, sq: Math.sin(t * 1.4) * 0.016, L: [0.5, -0.9, 0.2], R: [0.44, -0.86, 0.36], open: 0, smile: 0.72, lids: 0.36, bh: -0.02 }),
};
/** rest: what they do when nothing is going on. tricks: what they get up to in between. */
export const MOODS = {
  cheerful: { rest: 'idle', tricks: ['wave', 'cheer', 'dance'], beat: 1.25, bounce: 1.1 },
  bold: { rest: 'hips', tricks: ['cheer', 'present', 'wave'], beat: 0.9, bounce: 1.25 },
  chill: { rest: 'chill', tricks: ['wave', 'shy', 'dance'], beat: 0.7, bounce: 0.6 },
};
const KEYS = ['y', 'lx', 'lz', 'ry', 'sq', 'L0', 'L1', 'L2', 'R0', 'R1', 'R2', 'bl', 'br', 'bh', 'open', 'smile', 'lids', 'fl', 'fr'];

export class Pal {
  /** @param {() => number} next the dice from mark.js. light: made for a phone. */
  constructor(next, light = false) {
    this.next = next;
    this.kit = stuff(light);
    this.on = { hat: 'none', eyes: 'none', outfit: 'none', hand: 'none' };
    this.rack = {}; this.worn = {}; this.marks = {}; this.aspect = 0; this.trim = new Color('#1f1c19');
    this.made = {};
    this.root = new Group();
    this.body = new Group();
    this.root.add(this.body);
    this.now = {}; this.vel = {};
    this.mind = MOODS.cheerful;
    this.move = 'idle';
    this.t = 0; this.wait = 2.4; this.blink = 0; this.nextBlink = 1; this.gaze = [0, 0]; this.dart = [0, 0, 0];
    this.color = new Color(COLORS.teal); this.goal = this.color.clone();
    this.turn = 0; this.turnV = 0; this.hopT = 9; this.held = false;
    this.build();
    // One hidden scrap of everything, so that whatever gets put on later is ready to be drawn
    const scrap = new BufferGeometry(); scrap.setAttribute('position', new BufferAttribute(new Float32Array(9), 3)); scrap.setAttribute('normal', new BufferAttribute(new Float32Array(9), 3)); scrap.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2)); scrap.setAttribute('color', new BufferAttribute(new Float32Array(9), 3));
    const scraps = new Group(); scraps.visible = false; scraps.add(...Object.values(this.kit.m).map((k) => mesh(scrap, k))); this.root.add(scraps);
    KEYS.forEach((k) => { this.now[k] = 0; this.vel[k] = 0; });
  }

  /** Builds one of them ahead of time, out of sight, so that changing into it later costs nothing. */
  make(kind) {
    if (this.made[kind]) return this.made[kind];
    const { m } = this.kit; const cast = mold(kind); const g = cast.g.clone(true);
    g.traverse((o) => { if (o.isMesh) o.material = m[o.material.name]; });
    g.visible = false;
    this.body.add(g);
    const find = (n) => g.getObjectByName(n) || null;
    const b = { ...cast, g, top: find('top'), bare: cast.bare ? find(cast.bare.name) : null, mark: find('mark'), puffs: find('puffs') };
    this.made[kind] = b;
    return b;
  }

  build() {
    const { m } = this.kit;
    this.arms = [-1, 1].map(() => new Limb(0.135, 0.125, m.limb));
    this.legs = [-1, 1].map(() => new Limb(0.16, 0.15, m.limb, 6));
    const pads = new Set();
    this.hands = [-1, 1].map((s) => {
      const g = new Group(); const f = new Group(); pads.add(f);
      g.add(mesh(put(new TorusGeometry(0.17, 0.075, 8, 18), 0, 0.02, 0, Math.PI / 2), m.cuff), mesh(new SphereGeometry(0.235, 16, 12).scale(0.98, 1, 0.72).translate(0, 0.24, 0), m.glove));
      f.position.set(0, 0.36, 0);
      f.add(mesh(weld([-1, 0, 1].map((i) => new CapsuleGeometry(0.083, 0.15, 4, 9).translate(0, 0.1, 0).rotateZ(-i * 0.3).translate(i * 0.125, i ? 0 : 0.03, 0))), m.glove));
      const thumb = mesh(new CapsuleGeometry(0.08, 0.13, 4, 9).translate(0, 0.1, 0).rotateZ(s * 1.05).translate(-s * 0.17, 0.2, 0.05), m.glove);
      g.add(f, thumb); g.userData = { f };
      return fuse(g, pads);
    });
    this.feet = [-1, 1].map(() => {
      const g = new Group();
      const up = new SphereGeometry(0.36, 20, 14).scale(0.84, 0.72, 1.28); const p = up.attributes.position;
      for (let i = 0; i < p.count; i += 1) { if (p.getY(i) < -0.06) p.setY(i, -0.06); }
      up.computeVertexNormals();
      g.add(mesh(up.translate(0, 0.19, 0.14), m.shoe), mesh(lathe(soft([[0, 0], [0.36, 0], [0.36, 0.15], [0, 0.15]], 0.06, 2), 26).scale(0.9, 1, 1.4).translate(0, 0, 0.14), m.sole), mesh(new SphereGeometry(0.3, 16, 8, 0, TAU, 0, Math.PI / 2).scale(0.92, 0.72, 0.78).translate(0, 0.14, 0.42), m.sole), mesh(weld([0, 1, 2].map((i) => new CapsuleGeometry(0.022, 0.2, 2, 6).rotateZ(Math.PI / 2).translate(0, 0.445 - i * 0.045, 0.1 + i * 0.1))), m.sole));
      return fuse(g);
    });
    this.eyes = [-1, 1].map((s) => {
      const g = new Group(); const ball = mesh(new SphereGeometry(0.33, 24, 18), m.white, false);
      const lid = mesh(new SphereGeometry(0.345, 22, 10, 0, TAU, 0, Math.PI / 2), m.skin, false); const low = mesh(new SphereGeometry(0.342, 22, 10, 0, TAU, 0, Math.PI / 2), m.skin, false);
      g.add(ball, lid, low); g.scale.set(1, 1.14, 0.62);
      const brow = mesh(new CapsuleGeometry(0.062, 0.3, 4, 10).rotateZ(Math.PI / 2), m.brow, false);
      return { g, ball, lid, low, brow, s, turn: 0, at: [0, 0], bz: 0, spot: [0, 0, 0] };
    });
    /** What they carry hangs from the hand and stays upright */
    this.held3 = new Group(); this.body.add(this.held3);
    this.mouthMat = mouthMaterial();
    this.patch = new PlaneGeometry(2.1, 1.05, 28, 10);
    this.patch.setAttribute('flat2', new BufferAttribute(new Float32Array(this.patch.attributes.position.count * 2), 2));
    this.flat = this.patch.attributes.position.array.slice();
    this.mouth = new Mesh(this.patch, this.mouthMat);
    this.mouth.renderOrder = 3;
    this.body.add(...this.arms.map((a) => a.mesh), ...this.hands, this.mouth, ...this.eyes.flatMap((e) => [e.g, e.brow]));
    this.root.add(...this.legs.map((l) => l.mesh), ...this.feet);
  }

  /** How far forward the front is at a spot on it. */
  front(x, y) { const b = this.b; if (b.flat) return b.flat; const r = b.r(y); return Math.sqrt(Math.max(0.02, r * r - x * x)); }

  /** Becomes another one. */
  wear(kind) {
    if (this.b) this.b.g.visible = false;
    this.kind = kind;
    this.b = this.make(kind);
    this.b.g.visible = true;
    this.b.g.scale.setScalar(1);
    const { b } = this;
    const skin = this.kit.m.skin;
    this.skinDye = b.lid === 'dye';
    if (!this.skinDye) skin.color.set(b.lid);
    // The mouth wraps around whatever this one is
    const p = this.patch.attributes.position; const f = this.patch.attributes.flat2;
    const fy = b.face - 0.5;
    const R = b.flat ? 0 : b.r(b.face);
    for (let i = 0; i < p.count; i += 1) {
      const x = this.flat[i * 3]; const y = this.flat[i * 3 + 1];
      const a = R ? x / R : 0; const Y = fy + y; const r = b.flat ? 0 : b.r(Y) + 0.012;
      p.setXYZ(i, R ? Math.sin(a) * r : x, Y, R ? Math.cos(a) * r : b.flat + 0.006);
      f.setXY(i, x, y);
    }
    p.needsUpdate = f.needsUpdate = true;
    this.patch.computeBoundingSphere();
    for (const e of this.eyes) {
      const x = e.s * b.eyes; const y = b.face + 0.06; const z = this.front(x, y) + (b.out || 0); const turn = b.flat ? 0 : Math.asin(clamp(x / b.r(y), -1, 1)) * 0.8;
      e.g.position.set(x, y, z - 0.05); e.g.rotation.y = turn; e.turn = turn;
      e.spot = [x, y, z - 0.05]; e.at = [x * 1.04, y + (b.brow || 0.53)]; e.bz = this.front(x, Math.min(y + 0.5, b.flat ? 9 : 2.5)) + 0.05 + (b.out || 0);
    }
    this.paintIt();
    this.dress();
  }

  /**
   * Puts things on, or takes them off: { hat, eyes, outfit, hand }. Each is made once, the first time it is asked for.
   */
  dress(next = {}) {
    Object.assign(this.on, next);
    const { b, on, kit: { m } } = this;
    if (!b) return;
    for (const slot of Object.keys(on)) {
      const item = on[slot]; const key = `${slot === 'hat' || slot === 'hand' ? '' : this.kind}:${slot}:${item}`;
      if (this.worn[slot] && this.worn[slot] !== this.rack[key]) this.worn[slot].visible = false;
      if (!(key in this.rack)) { const o = sew(slot, item, { b, m, eyes: this.eyes.map((e) => ({ at: e.spot, turn: e.turn, s: e.s })) }); this.rack[key] = o; if (o) (slot === 'hand' ? this.held3 : this.body).add(o); }
      this.worn[slot] = this.rack[key];
      if (this.worn[slot]) this.worn[slot].visible = true;
    }
    const hat = this.worn.hat;
    if (hat) { const [x, y, z, k] = b.hat; hat.position.set(x, y, z); hat.scale.setScalar(k); }
    if (b.bare) b.bare.visible = !hat;
    // A jacket has sleeves
    const sleeves = on.outfit === 'jacket';
    this.arms.forEach((a) => { a.mesh.material = sleeves ? m.cloth : m.limb; a.r0 = sleeves ? 0.19 : 0.135; a.r1 = sleeves ? 0.165 : 0.125; });
    this.sign();
  }

  /** What their clothes are colored with. */
  wash(hex) {
    const { m } = this.kit; this.trim.set(hex);
    m.cloth.color.copy(this.trim); m.shell.color.copy(this.trim);
    // The straps and edges are the same color a little lighter, or a little darker if it was light to start with
    const hsl = { h: 0, s: 0, l: 0 }; this.trim.getHSL(hsl); m.strap.color.setHSL(hsl.h, hsl.s, clamp(hsl.l + (hsl.l > 0.5 ? -0.13 : 0.1), 0, 1));
  }

  /** Their own logo, on whatever has room for it. aspect: how much wider than high it is. Nothing takes it off again. */
  logo(texture = null, aspect = 1) {
    this.kit.m.logo.map = texture || grains().blank;
    this.aspect = texture ? aspect : 0;
    if (this.b) this.sign();
  }

  /** Their name, for the sign they hold up until there is a logo to put on it. aspect: how much wider than high. */
  named(texture, aspect) { this.kit.m.words.map = texture; this.wide = aspect; if (this.b) this.sign(); }

  sign() {
    const { b, on, kit: { m } } = this;
    Object.values(this.marks).forEach((o) => { o.removeFromParent(); o.geometry.dispose(); });
    this.marks = this.aspect ? brand({ b, m: m.logo, on, aspect: this.aspect }) : this.wide && on.hand === 'sign' ? brand({ b: { ...b, logo: null }, m: m.words, on: { hand: 'sign' }, aspect: this.wide }) : {};
    if (this.marks.hat) this.worn.hat.add(this.marks.hat);
    if (this.marks.hand) this.worn.hand.add(this.marks.hand);
    if (this.marks.body) this.body.add(this.marks.body);
    if (b.mark) b.mark.visible = !this.marks.body || on.outfit === 'apron';
  }

  tint(hex, now) { this.goal.set(hex); if (now) { this.color.copy(this.goal); this.paintIt(); } }

  paintIt() {
    const { m, dye } = this.kit; const hsl = {};
    for (const [k, by] of Object.entries(dye)) { m[k].color.copy(this.color); if (by) { m[k].color.getHSL(hsl); m[k].color.setHSL(hsl.h, hsl.s, clamp(hsl.l + by)); } }
    if (this.skinDye) m.skin.color.copy(this.color);
    this.mouthMat.uniforms.blush.value.copy(this.color).lerp(Pal.ROSE, 0.75);
  }

  feel(name) { this.mind = MOODS[name] || MOODS.cheerful; this.act(this.mind.rest); this.wait = 1.2; }

  act(name, hold = 0) { this.move = name; this.t = 0; this.hold = hold; }

  hop(power = 1) { this.hopT = 0; this.hopP = power; }

  spinTo(turns = 1) { this.turnV += turns * 8.4; }

  /** at: where to look, side to side and up and down, each -1 to 1. */
  step(dt, now, at = [0, 0]) {
    const { b, mind, kit: { m } } = this;
    if (this.color.getHex() !== this.goal.getHex()) { this.color.lerp(this.goal, 1 - Math.exp(-dt * 9)); this.paintIt(); }
    this.t += dt;
    if (this.hold) { if (this.t > this.hold) this.act(mind.rest); } else { this.wait -= dt; if (this.wait < 0) { this.wait = 4.5 + this.next() * 4; this.act(mind.tricks[Math.floor(this.next() * mind.tricks.length)], 1.9); } }
    const g = (MOVES[this.move] || MOVES.idle)(this.t, mind);
    if (mind === MOODS.chill) g.lids = Math.max(g.lids, 0.32);
    if (mind === MOODS.bold) { g.bl -= 0.12; g.br += 0.05; g.smile = Math.min(g.smile, 0.86); g.lids = Math.max(g.lids, 0.17); }
    const goal = { ...g, L0: g.L[0], L1: g.L[1], L2: g.L[2], R0: g.R[0], R1: g.R[1], R2: g.R[2] };
    // A bag stays off the floor, and a sign clear of whoever is holding it
    const has = this.on.hand; if (has === 'bag') goal.L1 = Math.max(goal.L1, 1.02 - HIP - b.arm); else if (has === 'sign') { goal.L0 = Math.max(goal.L0, 0.82); goal.L2 = Math.max(goal.L2, 0.5); }
    const h = Math.min(dt, 0.034);
    for (const k of KEYS) { const stiff = k === 'sq' || k === 'y' ? 260 : k[0] === 'L' || k[0] === 'R' ? 120 : 150; this.vel[k] += ((goal[k] - this.now[k]) * stiff - this.vel[k] * (2 * Math.sqrt(stiff) * 0.62)) * h; this.now[k] += this.vel[k] * h; }
    const s = this.now;
    // A hop: down, up, and it lands soft
    this.hopT += dt;
    let up = Math.max(0, s.y); let sq = s.sq;
    if (this.hopT < 0.95) { const t = this.hopT; const p = this.hopP; if (t < 0.16) sq -= Math.sin((t / 0.16) * Math.PI * 0.5) * 0.2; else if (t < 0.62) { const f = (t - 0.16) / 0.46; up += 4 * f * (1 - f) * 0.95 * p; sq += 0.1 * Math.cos(f * Math.PI) ** 2; } else sq -= Math.sin(((t - 0.62) / 0.33) * Math.PI) * 0.16; }
    if (this.turn !== 0 || this.turnV !== 0) { if (!this.held) { const near = Math.round(this.turn / TAU) * TAU; this.turnV += ((near - this.turn) * (Math.abs(this.turnV) > 5 ? 2 : 30) - this.turnV * 3.4) * h; this.turn += this.turnV * h; } }
    this.up = up;
    this.root.rotation.y = this.turn + s.ry * 0.35;
    this.body.position.set(Math.sin(s.lz) * -0.4, HIP + up + sq * 0.5, 0);
    this.body.rotation.set(s.lx, s.ry * 0.65, s.lz);
    this.body.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
    // Whatever grows on top is dragged along behind
    if (b.top && b.sway) { this.swayV = (this.swayV || 0) + ((-s.lz * 1.2 - this.vel.lz * 0.05 - this.turnV * 0.03 - (this.sway || 0)) * 90 - (this.swayV || 0) * 6) * h; this.sway = clamp((this.sway || 0) + this.swayV * h, -0.5, 0.5); b.top.rotation.z = (this.kind === 'paint' ? -0.3 : 0) + (this.sway + Math.sin(now * 1.7) * 0.05) * b.sway; }
    if (b.puffs) b.smoke(b.puffs, now);
    /* Arms, from the sides of whatever it is */
    this.hands.forEach((hand, i) => {
      const side = i ? 1 : -1; const k = i ? 'R' : 'L';
      const x0 = b.r(b.arm) * 0.86;
      A.set(side * x0, b.arm, 0.12);
      C.set(side * (x0 + s[`${k}0`]), b.arm + s[`${k}1`], 0.12 + s[`${k}2`]);
      // Elbows go out and down, unless the hand is up high
      B.set(side * (x0 + Math.max(0.2, s[`${k}0`] * 0.6) + 0.34), b.arm + s[`${k}1`] * 0.32 - 0.22 * clamp(1 - s[`${k}1`]), 0.02);
      const limb = this.arms[i];
      limb.set(A, B, C);
      hand.position.copy(C);
      Q.copy(limb.end); M.lookAt(ZERO, Q, UP); hand.quaternion.setFromRotationMatrix(M);
      hand.rotateX(-Math.PI / 2);
      const curl = !i && this.worn.hand ? 1 : 1 - s[i ? 'fr' : 'fl'];
      hand.userData.f.rotation.x = -curl * 1.05;
      hand.userData.f.scale.setScalar(1 + (1 - curl) * 0.05);
    });
    if (this.worn.hand) {
      // It swings a little behind the hand, and stays more or less upright
      const hand = this.hands[0]; const lean = clamp((hand.position.x - (this.wasX ?? hand.position.x)) * 9, -0.5, 0.5); this.wasX = hand.position.x;
      this.swing = (this.swing || 0) + (lean - (this.swing || 0)) * (1 - Math.exp(-h * 8));
      this.held3.position.set(hand.position.x, hand.position.y, hand.position.z + (on3(this) ? 0.1 : 0.16)); this.held3.rotation.set(0, -0.1, (on3(this) ? 0 : 0.16) + this.swing * (on3(this) ? 1 : -1) - s.lz);
    }
    /* Legs: the feet stay where they are unless both are off the floor */
    this.feet.forEach((foot, i) => {
      const side = i ? 1 : -1;
      const off = Math.max(0, up - 0.02);
      foot.position.set(side * 0.44, off * 0.94, 0.02); foot.rotation.set(off * 0.5, side * 0.22, 0);
      A.set(side * 0.4, HIP + 0.12 + up, 0); A.x += Math.sin(s.lz) * -0.3; B.set(side * 0.43, HIP * 0.6 + off, 0.03); C.set(side * 0.44, 0.3 + off * 0.94, 0.02);
      this.legs[i].set(A, B, C);
    });
    /* Eyes. They get there before the rest of the body does. */
    this.dart[2] -= dt; if (this.dart[2] < 0) this.dart = [(this.next() - 0.5) * 0.3, (this.next() - 0.5) * 0.16, 0.5 + this.next() * 1.8];
    this.gaze[0] += (at[0] + this.dart[0] - this.gaze[0]) * (1 - Math.exp(-dt * 14)); this.gaze[1] += (at[1] + this.dart[1] - this.gaze[1]) * (1 - Math.exp(-dt * 14));
    this.nextBlink -= dt; if (this.nextBlink < 0) { this.blink = 0.2; this.nextBlink = 1.8 + this.next() * 3.4; }
    this.blink = Math.max(0, this.blink - dt);
    const shut = this.blink ? Math.sin((1 - this.blink / 0.2) * Math.PI) : 0;
    const lids = Math.max(shut, clamp(s.lids));
    for (const e of this.eyes) {
      e.ball.rotation.set(-this.gaze[1] * 0.42, this.gaze[0] * 0.55 - e.turn * 0.75, 0);
      e.lid.rotation.x = mix(-1.02, Math.PI / 2 + 0.12, lids); e.low.rotation.x = Math.PI + 1.12 - clamp(s.smile) * 0.1 - shut * 0.5;
      const [x, y] = e.at; const raise = (e.s < 0 ? s.bl : s.br); const lift = s.bh * 0.9 + Math.abs(raise) * 0.1 - lids * 0.05;
      e.brow.position.set(x, y + lift, e.bz); e.brow.rotation.set(0, e.turn * 1.1, e.s * -0.12 - e.s * raise * -1);
    }
    const u = this.mouthMat.uniforms;
    u.open.value = clamp(s.open); u.smile.value = s.smile; u.wide.value = mix(0.27, 0.34, clamp(s.open)); u.tilt.value = mind === MOODS.bold ? 0.14 : 0;
    m.shoe.color.copy(m.cuff.color);
  }
}
/** A bag hangs from the hand. Anything else stands up out of it. */
const on3 = (p) => p.on.hand === 'bag';
Pal.ROSE = new Color('#ff7d62');
const A = new Vector3(); const B = new Vector3(); const C = new Vector3(); const Q = new Vector3(); const ZERO = new Vector3(); const UP = new Vector3(0, 0, 1); const M = new Matrix4();
