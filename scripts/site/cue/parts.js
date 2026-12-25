/** Every shape Cue is made of. Units: Cue stands about 4.6 tall with the floor at y = 0. */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CircleGeometry, CylinderGeometry, ExtrudeGeometry,
  Group, LatheGeometry, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, Path, RepeatWrapping, RingGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOGO_H, LOGO_PATH, LOGO_W } from './logo.js';

export const GOLD = '#ffb200';

/** Shades a shape as one smooth piece, and keeps an edge only where two faces turn more than `turn` radians. */
const smooth = (geo, turn = 1) => toCreasedNormals(geo, turn);

/* ——— Materials ——— */
function grain() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const img = g.createImageData(256, 256);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 118 + Math.random() * 20;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  // Soft dents over the fine grain, so it reads as molded clay and not noise.
  g.filter = 'blur(5px)';
  for (let i = 0; i < 90; i += 1) {
    g.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,.08)' : 'rgba(0,0,0,.08)';
    g.beginPath();
    g.ellipse(Math.random() * 256, Math.random() * 256, 6 + Math.random() * 18, 4 + Math.random() * 10, Math.random() * 3, 0, 7);
    g.fill();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(2, 2);
  return t;
}

export function materials() {
  const bump = grain();
  const clay = (color, extra) => new MeshPhysicalMaterial({ color, roughness: 0.66, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.6, sheen: 0.35, sheenRoughness: 0.6, sheenColor: '#7d7a7c', bumpMap: bump, bumpScale: 0.6, ...extra });
  return {
    body: clay('#343135'),
    dark: clay('#262428', { roughness: 0.7 }),
    joint: clay('#302d31'),
    gold: clay(GOLD, { roughness: 0.4, clearcoat: 0.5, clearcoatRoughness: 0.3, bumpScale: 0.25 }),
    blade: new MeshPhysicalMaterial({ color: '#ffb60a', emissive: '#ff9d00', emissiveIntensity: 0.2, roughness: 0.34, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.25, flatShading: true, side: 2 }),
    bezel: new MeshPhysicalMaterial({ color: '#0c0b0d', roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.12 }),
    pupil: new MeshPhysicalMaterial({ color: '#060507', roughness: 0.5, envMapIntensity: 0.25 }),
    glass: new MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.04, transparent: true, opacity: 0.1, clearcoat: 1, clearcoatRoughness: 0.03, depthWrite: false, envMapIntensity: 1.6 }),
    white: clay('#f5f1ea', { roughness: 0.62, clearcoat: 0.12 }),
    glint: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  };
}

const mesh = (geo, mat, parent, pos, rot) => {
  const m = new Mesh(geo, mat);
  if (pos) m.position.set(...pos);
  if (rot) m.rotation.set(...rot);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
};

/* ——— The logo, as raised gold blades ——— */
function logoShapes() {
  const nums = LOGO_PATH.match(/[MLC]|-?\d+(?:\.\d+)?/g);
  const shapes = [];
  let s = null;
  let cmd = '';
  let i = 0;
  const X = () => Number(nums[i++]) - LOGO_W / 2;
  const Y = () => LOGO_H / 2 - Number(nums[i++]);
  while (i < nums.length) {
    if (/[MLC]/.test(nums[i])) cmd = nums[i++];
    if (cmd === 'M') { s = new Shape(); shapes.push(s); s.moveTo(X(), Y()); cmd = 'L'; }
    else if (cmd === 'L') s.lineTo(X(), Y());
    else s.bezierCurveTo(X(), Y(), X(), Y(), X(), Y());
  }
  return shapes;
}
export function logo(mats, height) {
  const geo = new ExtrudeGeometry(logoShapes(), { depth: 30, bevelEnabled: true, bevelSize: 6, bevelThickness: 12, bevelSegments: 3, curveSegments: 10 });
  const m = new Mesh(geo, mats.gold);
  m.scale.setScalar(height / LOGO_H);
  m.castShadow = true;
  return m;
}

/* ——— Film reel ——— */
export function reel(mats, r, depth, holes = 5) {
  const g = new Group();
  const disc = new Shape();
  disc.absarc(0, 0, r - 0.07, 0, Math.PI * 2);
  for (let i = 0; i < holes; i += 1) {
    const a = (i / holes) * Math.PI * 2 + 0.3;
    const h = new Path();
    h.absarc(Math.cos(a) * r * 0.56, Math.sin(a) * r * 0.56, r * 0.18, 0, Math.PI * 2, true);
    disc.holes.push(h);
  }
  const geo = new ExtrudeGeometry(disc, { depth: 0.1, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.07, bevelSegments: 6, curveSegments: 72 });
  const plate = smooth(geo, 0.9);
  mesh(plate, mats.body, g, [0, 0, depth / 2 - 0.12]);
  mesh(plate, mats.body, g, [0, 0, -depth / 2 + 0.02]);
  // The film itself, wound between the two plates. Gold shows through the holes.
  mesh(new CylinderGeometry(r * 0.86, r * 0.86, depth - 0.2, 56), mats.gold, g, null, [Math.PI / 2, 0, 0]);
  mesh(new CylinderGeometry(r * 0.17, r * 0.19, 0.12, 32), mats.gold, g, [0, 0, depth / 2 + 0.07], [Math.PI / 2, 0, 0]);
  mesh(new CylinderGeometry(r * 0.07, r * 0.07, 0.14, 20), mats.dark, g, [0, 0, depth / 2 + 0.08], [Math.PI / 2, 0, 0]);
  return g;
}

/* ——— The eye: a real aperture ——— */
const BLADES = 7;
const ARC = 6;
export class Aperture {
  constructor(mats, R) {
    this.R = R;
    const verts = BLADES * (ARC + 1) * 3 * 3;
    this.geo = new BufferGeometry();
    this.geo.setAttribute('position', new BufferAttribute(new Float32Array(verts), 3));
    this.geo.setAttribute('uv', new BufferAttribute(new Float32Array((verts / 3) * 2), 2));
    this.mesh = new Mesh(this.geo, mats.blade);
    this.mesh.frustumCulled = false;
    this.last = -1;
    this.set(0.5);
  }

  /** t: 0 stopped down, 1 wide open. */
  set(t) {
    if (Math.abs(t - this.last) < 0.002) return;
    this.last = t;
    const { R } = this;
    const r = R * (0.1 + 0.62 * t);
    const spin = 0.5 + (1 - t) * 1.1;
    const p = this.geo.attributes.position;
    const P = [];
    const Q = [];
    for (let i = 0; i <= BLADES; i += 1) {
      const a = spin + (i / BLADES) * Math.PI * 2;
      P.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    for (let i = 0; i < BLADES; i += 1) {
      const [x, y] = P[i];
      const [nx, ny] = P[i + 1];
      const dx = nx - x;
      const dy = ny - y;
      const l = Math.hypot(dx, dy);
      const ux = dx / l;
      const uy = dy / l;
      const b = nx * ux + ny * uy;
      const k = -b + Math.sqrt(Math.max(0, b * b - (nx * nx + ny * ny) + R * R));
      Q[i + 1] = Math.atan2(ny + uy * k, nx + ux * k);
    }
    Q[0] = Q[BLADES] - Math.PI * 2;
    let n = 0;
    const put = (x, y, z) => { p.setXYZ(n, x, y, z); n += 1; };
    const LOW = 0;
    const HIGH = 0.085;
    for (let i = 0; i < BLADES; i += 1) {
      const a = P[i];
      const b = P[i + 1];
      let a0 = Q[i];
      let a1 = Q[i + 1];
      while (a1 < a0) a1 += Math.PI * 2;
      while (a1 - a0 > Math.PI * 1.6) a0 += Math.PI * 2;
      // Each blade tilts a little, so the next one tucks under it and every edge catches light.
      const outer = [];
      for (let k = 0; k <= ARC; k += 1) {
        const f = k / ARC;
        const q = a0 + (a1 - a0) * f;
        outer.push([Math.cos(q) * R, Math.sin(q) * R, LOW + (HIGH - LOW) * f]);
      }
      const A = [a[0], a[1], LOW];
      const B = [b[0], b[1], HIGH];
      for (let k = 0; k < ARC; k += 1) { put(...A); put(...outer[k]); put(...outer[k + 1]); }
      put(...A); put(...outer[ARC]); put(...B);
    }
    p.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export function eye(mats) {
  const g = new Group();
  // Housing
  mesh(new TorusGeometry(0.79, 0.1, 20, 72), mats.dark, g, [0, 0, 0.02]);
  mesh(new TorusGeometry(0.69, 0.055, 16, 72), mats.bezel, g, [0, 0, 0.07]);
  const back = mesh(new CircleGeometry(0.7, 48), mats.pupil, g, [0, 0, 0.02]);
  back.castShadow = false;
  // Everything that moves with the gaze
  const ball = new Group();
  g.add(ball);
  const ap = new Aperture(mats, 0.655);
  ap.mesh.position.z = 0.07;
  ap.mesh.receiveShadow = true;
  ball.add(ap.mesh);
  const pupil = mesh(new CircleGeometry(0.6, 48), mats.pupil, ball, [0, 0, 0.055]);
  pupil.castShadow = false;
  const glint = new Mesh(new CircleGeometry(0.115, 32), mats.glint);
  glint.scale.set(0.82, 1.15, 1);
  glint.position.set(0.2, 0.2, 0.34);
  const glint2 = new Mesh(new CircleGeometry(0.045, 24), mats.glint);
  glint2.position.set(-0.17, -0.2, 0.34);
  ball.add(glint, glint2);
  // Glass
  const dome = new Mesh(new SphereGeometry(0.685, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), mats.glass);
  dome.rotation.x = Math.PI / 2;
  dome.scale.y = 0.62;
  dome.renderOrder = 3;
  g.add(dome);
  // Lids: half shells that roll out of the body
  const lidGroup = new Group();
  lidGroup.scale.z = 0.72;
  g.add(lidGroup);
  const half = new SphereGeometry(0.76, 48, 20, 0, Math.PI * 2, 0, Math.PI / 2);
  const makeLid = () => {
    const h = new Group();
    mesh(half, mats.body, h);
    const rim = mesh(new TorusGeometry(0.765, 0.085, 18, 64, Math.PI), mats.body, h, null, [Math.PI / 2, 0, 0]);
    rim.scale.z = 1.5;
    lidGroup.add(h);
    return h;
  };
  const upper = makeLid();
  const lower = makeLid();
  return { group: g, ball, aperture: ap, upper, lower, lidGroup, glint, glint2 };
}

/* ——— Bendy arms and legs ——— */
export function hose(mats, count, r, len) {
  const pts = [];
  const half = len / 2;
  for (let i = 0; i <= 10; i += 1) {
    const f = i / 10;
    const y = -half + f * len;
    const edge = Math.min(f, 1 - f) * 2;
    pts.push(new Vector2(r * (0.88 + 0.12 * Math.sqrt(Math.min(1, edge * 2.6))), y));
  }
  pts.unshift(new Vector2(0, -half));
  pts.push(new Vector2(0, half));
  const geo = new LatheGeometry(pts, 32);
  const g = new Group();
  for (let i = 0; i < count; i += 1) mesh(geo, mats.joint, g);
  return g;
}

/* ——— Glove ——— */
export function hand(mats, mirror) {
  const g = new Group();
  const inner = new Group();
  inner.scale.set(mirror ? -1.13 : 1.13, 1.13, 1.13);
  g.add(inner);
  const cuff = mesh(new TorusGeometry(0.17, 0.085, 14, 28), mats.body, inner, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  cuff.scale.z = 1.2;
  const palm = mesh(new SphereGeometry(0.3, 32, 24), mats.body, inner, [0, 0.27, 0]);
  palm.scale.set(1.02, 0.98, 0.72);
  const fingers = [];
  const f1 = new CapsuleGeometry(0.098, 0.13, 8, 18);
  const f2 = new CapsuleGeometry(0.095, 0.1, 8, 18);
  for (let i = 0; i < 4; i += 1) {
    const base = new Group();
    base.position.set(0.225 - i * 0.15, 0.43 - Math.abs(i - 1.3) * 0.022, 0.02);
    base.rotation.z = -(0.225 - i * 0.15) * 0.55;
    mesh(f1, mats.body, base, [0, 0.09, 0]);
    const tip = new Group();
    tip.position.set(0, 0.19, 0);
    mesh(f2, mats.body, tip, [0, 0.07, 0]);
    base.add(tip);
    inner.add(base);
    fingers.push({ base, tip, z: base.rotation.z });
  }
  const thumb = new Group();
  thumb.position.set(0.2, 0.2, 0.06);
  mesh(new CapsuleGeometry(0.108, 0.14, 8, 18), mats.body, thumb, [0, 0.1, 0]);
  const tip = new Group();
  tip.position.y = 0.2;
  mesh(new CapsuleGeometry(0.105, 0.1, 8, 18), mats.body, tip, [0, 0.07, 0]);
  thumb.add(tip);
  inner.add(thumb);
  return { group: g, fingers, thumb, thumbTip: tip };
}

/* ——— Sneaker ——— */
function shoeTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f3ec';
  g.fillRect(0, 0, 1024, 512);
  // u runs heel to toe across the width, v runs over the shoe from one side to the other.
  g.fillStyle = GOLD;
  for (const flip of [1, -1]) {
    g.save();
    g.translate(0, 256);
    g.scale(1, flip);
    g.beginPath();
    g.moveTo(-10, -256);
    g.lineTo(520, -256);
    g.bezierCurveTo(360, -235, 270, -170, 210, -84);
    g.lineTo(-10, -84);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(0,0,0,.16)';
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(610, -256);
    g.bezierCurveTo(600, -150, 660, -90, 700, 0);
    g.stroke();
    g.restore();
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function footWidth(u) {
  // Half width from heel (0) to toe (1)
  const round = Math.sqrt(Math.max(0, 1 - Math.pow(2 * u - 1, 4)));
  return (0.235 + 0.085 * u) * Math.pow(round, 0.72);
}
function footHeight(u) {
  const k = [[0, 0.36], [0.08, 0.44], [0.3, 0.46], [0.5, 0.36], [0.72, 0.24], [0.9, 0.2], [1, 0.1]];
  for (let i = 1; i < k.length; i += 1) {
    if (u <= k[i][0]) {
      const f = (u - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
      const s = f * f * (3 - 2 * f);
      return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * s;
    }
  }
  return 0.1;
}
export function shoe(mats) {
  const L = 1.06;
  const g = new Group();
  const slab = (grow, y0, y1, mat, bevel) => {
    const pts = [];
    for (let i = 0; i <= 40; i += 1) { const u = i / 40; pts.push(new Vector2(footWidth(u) * grow, (u - 0.32) * L * (1 + (grow - 1) * 0.5))); }
    for (let i = 40; i >= 0; i -= 1) { const u = i / 40; pts.push(new Vector2(-footWidth(u) * grow, (u - 0.32) * L * (1 + (grow - 1) * 0.5))); }
    const geo = new ExtrudeGeometry(new Shape(pts), { depth: y1 - y0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 8 });
    geo.rotateX(Math.PI / 2);
    mesh(smooth(geo, 0.9), mat, g, [0, y1 - bevel, 0]);
  };
  slab(1.0, 0, 0.1, mats.gold, 0.035);
  slab(1.05, 0.08, 0.24, mats.white, 0.05);
  // Upper
  const U = 72;
  const V = 44;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= U; i += 1) {
    const u = i / U;
    const w = footWidth(u) * 0.96 + 0.004;
    const h = footHeight(u) * (u > 0.93 ? Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.93) / 0.07, 2))) * 0.9 + 0.1 : 1);
    for (let j = 0; j <= V; j += 1) {
      const a = (j / V) * Math.PI;
      const c = Math.cos(a);
      const s = Math.sin(a);
      pos.push(Math.sign(c) * Math.pow(Math.abs(c), 0.72) * w * (1 - 0.16 * s), 0.17 + Math.pow(s, 0.78) * h, (u - 0.32) * L * 0.985);
      uv.push(u, j / V);
    }
  }
  for (let i = 0; i < U; i += 1) for (let j = 0; j < V; j += 1) { const a = i * (V + 1) + j; const b = a + V + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const upper = mats.white.clone();
  upper.map = mats.shoeMap || (mats.shoeMap = shoeTexture());
  upper.color.set('#ffffff');
  upper.side = 2;
  mesh(geo, upper, g);
  // A point on the shoe: u from heel to toe, turn from one side (0) over the top to the other (1)
  const on = (u, turn, out) => {
    const an = turn * Math.PI;
    const co = Math.cos(an);
    const si = Math.sin(an);
    const w = footWidth(u) * 0.96 + out;
    return new Vector3(Math.sign(co) * Math.pow(Math.abs(co), 0.72) * w * (1 - 0.16 * si), 0.17 + Math.pow(si, 0.78) * footHeight(u) + out, (u - 0.32) * L * 0.985);
  };
  const strap = (u, from, r, mat, out, sweep = 0) => {
    const pts = [];
    for (let i = 0; i <= 12; i += 1) { const k = i / 12; pts.push(on(u + sweep * Math.pow(Math.abs(k * 2 - 1), 2), from + (1 - from * 2) * k, out)); }
    const curve = new CatmullRomCurve3(pts);
    mesh(new TubeGeometry(curve, 28, r, 12), mat, g);
    [pts[0], pts[12]].forEach((q) => mesh(new SphereGeometry(r, 14, 10), mat, g, [q.x, q.y, q.z]));
  };
  // Padded collar, sock, tongue, three fat laces and the toe cap's raised edge
  const collar = mesh(new TorusGeometry(0.2, 0.08, 18, 40), mats.white, g, [0, 0.53, -0.13], [Math.PI / 2 - 0.2, 0, 0]);
  collar.scale.set(0.98, 1.16, 1.15);
  const sock = mesh(new TorusGeometry(0.175, 0.085, 16, 36), mats.dark, g, [0, 0.65, -0.13], [Math.PI / 2 - 0.08, 0, 0]);
  sock.scale.set(1, 1.08, 1);
  mesh(new CylinderGeometry(0.19, 0.2, 0.22, 28), mats.dark, g, [0, 0.55, -0.13]);
  mesh(new RoundedBoxGeometry(0.2, 0.2, 0.1, 6, 0.05), mats.white, g, [0, 0.6, 0.135], [-0.5, 0, 0]);
  [0.5, 0.6, 0.7].forEach((u) => strap(u, 0.24, 0.041, mats.white, 0.018, -0.02));
  strap(0.8, 0.06, 0.016, mats.white, 0.004, -0.09);
  return g;
}

/* ——— Clapperboard ——— */
export function slate(mats) {
  const g = new Group();
  const board = mesh(new RoundedBoxGeometry(1.5, 1.0, 0.09, 4, 0.045), mats.dark, g);
  const face = new Mesh(new RingGeometry(0, 1, 4), new MeshPhysicalMaterial({ roughness: 0.6 }));
  face.geometry.dispose();
  const plane = new BufferGeometry();
  plane.setAttribute('position', new BufferAttribute(new Float32Array([-0.71, -0.46, 0.05, 0.71, -0.46, 0.05, 0.71, 0.46, 0.05, -0.71, 0.46, 0.05]), 3));
  plane.setAttribute('normal', new BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  plane.setAttribute('uv', new BufferAttribute(new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]), 2));
  plane.setIndex([0, 1, 2, 0, 2, 3]);
  face.geometry = plane;
  g.add(face);
  const stripes = (flip) => {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 96;
    const x = c.getContext('2d');
    x.fillStyle = '#121113';
    x.fillRect(0, 0, 768, 96);
    x.fillStyle = GOLD;
    for (let i = -1; i < 8; i += 1) {
      const a = i * 128 + 20;
      const k = flip ? 52 : -52;
      x.beginPath();
      x.moveTo(a, 0); x.lineTo(a + 64, 0); x.lineTo(a + 64 - k, 96); x.lineTo(a - k, 96);
      x.fill();
    }
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    return new MeshPhysicalMaterial({ map: t, roughness: 0.45, clearcoat: 0.3 });
  };
  const barGeo = () => {
    const b = new RoundedBoxGeometry(1.52, 0.18, 0.12, 4, 0.035);
    const p = b.attributes.position;
    const uv = b.attributes.uv;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, p.getX(i) / 1.52 + 0.5, p.getY(i) / 0.18 + 0.5);
    return b;
  };
  mesh(barGeo(), stripes(false), g, [0, 0.58, 0.01]);
  const arm = new Group();
  arm.position.set(-0.7, 0.68, 0.01);
  mesh(barGeo(), stripes(true), arm, [0.7, 0.1, 0]);
  g.add(arm);
  mesh(new CylinderGeometry(0.06, 0.06, 0.16, 20), mats.gold, g, [-0.7, 0.67, 0.02], [Math.PI / 2, 0, 0]);
  return { group: g, arm, face, board };
}

const slateCache = new Map();
/** The words on the board. Cached, so two Cues on one page can hold two different boards. */
export function slateTexture({ title = 'COCHRAN FILMS', scene = '1', take = '1' }) {
  const key = `${title}|${scene}|${take}`;
  if (slateCache.has(key)) return slateCache.get(key);
  const c = document.createElement('canvas');
  c.width = 1136;
  c.height = 736;
  const g = c.getContext('2d');
  g.fillStyle = '#17161a';
  g.fillRect(0, 0, 1136, 736);
  g.fillStyle = '#ffffff';
  let size = 190;
  const lines = title.split('\n');
  const font = () => { g.font = `800 ${size}px Poppins, Inter, sans-serif`; };
  font();
  g.letterSpacing = '-6px';
  while (Math.max(...lines.map((l) => g.measureText(l).width)) > 1010 || size * lines.length * 1.02 > 440) { size -= 6; font(); }
  g.textBaseline = 'middle';
  const h = size * 1.0;
  lines.forEach((l, i) => {
    g.fillStyle = i === lines.length - 1 && lines.length > 1 ? GOLD : '#ffffff';
    g.fillText(l, 60, 260 + (i - (lines.length - 1) / 2) * h);
  });
  g.letterSpacing = '0px';
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(60, 512); g.lineTo(1076, 512); g.moveTo(400, 512); g.lineTo(400, 700); g.moveTo(740, 512); g.lineTo(740, 700);
  g.stroke();
  const cell = (x, k, v) => {
    g.fillStyle = 'rgba(255,255,255,.62)';
    g.font = '700 36px Inter, sans-serif';
    g.fillText(k, x, 560);
    g.fillStyle = '#ffffff';
    g.font = '800 92px Poppins, Inter, sans-serif';
    g.fillText(v, x, 646);
  };
  cell(60, 'SCENE', String(scene));
  cell(432, 'TAKE', String(take));
  cell(772, 'ROLL', 'CF');
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  slateCache.set(key, t);
  return t;
}

/* ——— Camera body ——— */
export function cameraBody(mats) {
  const g = new Group();
  const box = new RoundedBoxGeometry(2.36, 2.02, 1.74, 14, 0.42);
  // A little puff, so no face is dead flat.
  const p = box.attributes.position;
  const v = new Vector3();
  for (let i = 0; i < p.count; i += 1) {
    v.fromBufferAttribute(p, i);
    const x = v.x / 1.18;
    const y = v.y / 0.99;
    const z = v.z / 0.86;
    v.x += Math.sign(v.x) * 0.05 * Math.max(0, (1 - y * y) * (1 - z * z)) * (Math.abs(x) > 0.98 ? 1 : 0);
    v.y += Math.sign(v.y) * 0.05 * Math.max(0, (1 - x * x) * (1 - z * z)) * (Math.abs(y) > 0.98 ? 1 : 0);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  mesh(smooth(box, 2), mats.body, g);
  // Hips
  mesh(new RoundedBoxGeometry(1.7, 0.34, 1.16, 6, 0.14), mats.dark, g, [0, -1.02, 0]);
  // Panel on the side: record button, logo, slot
  mesh(new RoundedBoxGeometry(0.08, 1.32, 1.12, 4, 0.035), mats.dark, g, [-1.185, 0, 0]);
  const btn = mesh(new CylinderGeometry(0.1, 0.11, 0.13, 32), mats.gold, g, [-1.255, 0.5, 0.34], [0, 0, Math.PI / 2]);
  mesh(new TorusGeometry(0.125, 0.026, 12, 32), mats.bezel, g, [-1.235, 0.5, 0.34], [0, Math.PI / 2, 0]);
  const mark = logo(mats, 0.78);
  mark.position.set(-1.225, -0.07, 0.02);
  mark.rotation.y = -Math.PI / 2;
  g.add(mark);
  // Battery at the back
  mesh(new RoundedBoxGeometry(1.4, 1.3, 0.6, 6, 0.17), mats.dark, g, [-0.2, 0.02, -1.02]);
  // Matte box: a flared horn
  const horn = new RoundedBoxGeometry(0.86, 1.5, 1.3, 8, 0.09);
  const hp = horn.attributes.position;
  for (let i = 0; i < hp.count; i += 1) {
    const f = (hp.getX(i) + 0.43) / 0.86;
    const k = 0.52 + 0.56 * f;
    hp.setXYZ(i, hp.getX(i), hp.getY(i) * k, hp.getZ(i) * k);
  }
  mesh(smooth(horn, 1.1), mats.body, g, [1.66, 0.12, -0.2]);
  mesh(new RoundedBoxGeometry(0.05, 1.36, 1.16, 3, 0.02), mats.pupil, g, [2.075, 0.12, -0.2]);
  mesh(new RoundedBoxGeometry(0.2, 0.86, 0.78, 4, 0.07), mats.dark, g, [1.22, 0.12, -0.2]);
  return { group: g, btn };
}
