/**
 * Every shape Flare is made of. Flare is the Cochran Films character: a small film-set beast with a mane of real
 * aperture blades and a boom mic for a tail. Units: about 4.9 tall with the floor at y = 0.
 */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, CylinderGeometry, DynamicDrawUsage, Euler, ExtrudeGeometry,
  Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, NotEqualStencilFunc, Quaternion, ReplaceStencilOp, RingGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOGO_H, LOGO_PATH, LOGO_W } from './logo.js';
import { STUFF, bladed, bowed, eyeMaterial, pawUniforms, surface as made, trimmed, windscreen } from './real.js';

export const GOLD = '#ffb200';
const TAU = Math.PI * 2;

/** Shades a shape as one smooth piece, and keeps an edge only where two faces turn more than `turn` radians. */
const smooth = (geo, turn = 1) => toCreasedNormals(geo, turn);

/** The jackets a visitor can pick: cloth, trim. */
export const JACKETS = {
  cream: ['#efe5d4', '#332f30'],
  black: ['#363233', '#f3a200'],
  gold: ['#ef9f08', '#332f30'],
  carpet: ['#bd3324', '#efe5d4'],
};

/* ——— Materials ——— */
/**
 * What he is made of (real.js). Every name is a label for what a piece is made of. weld.js reads it off, and nearly
 * all of him ends up drawn with one surface program.
 */
export function materials() {
  const one = made();
  // His face has a hole where his mouth is open (see Mouth).
  const skin = made('#ffffff', { stencilWrite: true, stencilFunc: NotEqualStencilFunc, stencilRef: 1 });
  const jacket = made(JACKETS.cream[0]);
  const trim = made(JACKETS.cream[1]);
  const own = { skin, jacket, trim };
  /** @type {Record<string, any>} */
  const mats = {};
  const label = (stuff, material) => { const m = new MeshBasicMaterial(); m.userData = { stuff, material }; return m; };
  for (const [name, s] of Object.entries(STUFF)) mats[name] = label(s, own[name] || one);
  mats.skin = label({ ...STUFF.fur, name: 'skin' }, skin);
  // Each hand has a skin of its own, because each is held its own way.
  mats.paws = [0, 1].map(() => { const at = pawUniforms(); return { at, fur: label(STUFF.fur, made('#ffffff', {}, at)) }; });
  mats.paws.forEach((w) => { w.pad = label(STUFF.pad, w.fur.userData.material); w.trim = mats.trim; });
  mats.mic = mats.muzzle;
  mats.thread = mats.suede;
  mats.threadPale = mats.rubber;
  mats.lens = new MeshPhysicalMaterial({ color: '#141215', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  mats.family = (m) => (m.userData && m.userData.stuff ? { material: m.userData.material, stuff: m.userData.stuff } : null);
  let worn = 'cream';
  mats.wear = (name) => { const j = JACKETS[name] ? name : 'cream'; if (j === worn) return; worn = j; jacket.color.set(JACKETS[j][0]); trim.color.set(JACKETS[j][1]); };
  return mats;
}

/** @type {(geo: any, mat: any, parent?: any, pos?: number[], rot?: number[]) => any} */
const mesh = (geo, mat, parent, pos, rot) => {
  const m = new Mesh(geo, mat);
  if (pos) m.position.fromArray(pos);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  m.receiveShadow = true;
  if (parent) parent.add(m);
  return m;
};

/** What only a film camera gets close enough to see: every stitch. The studio renderer turns it on (cinema/take.js). */
export const detail = { fine: false };
/** How finely a round thing is cut: for the film camera, and for a screen, where he is a few hundred points tall. */
const cut = (film, screen) => (detail.fine ? film : screen);

/**
 * A surface from a rule: at(a, b, out) writes the point for a and b. as, bs: where to take points. It faces the way its
 * own rule turns, so a shape made of many of these has no seam where two meet.
 */
function sheet(at, as, bs, flip = false) {
  const w = bs.length;
  const n = as.length * w;
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const uv = new Float32Array(n * 2);
  const [o, u, v, u2, v2] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const E = 1e-3;
  as.forEach((a, i) => bs.forEach((b, j) => {
    const k = i * w + j;
    at(a, b, o).toArray(pos, k * 3);
    at(a + E, b, u); at(a - E, b, u2); at(a, b + E, v); at(a, b - E, v2);
    u.sub(u2).cross(v.sub(v2)).multiplyScalar(flip ? -1 : 1).normalize().toArray(nor, k * 3);
    uv[k * 2] = i / (as.length - 1); uv[k * 2 + 1] = j / (w - 1);
  }));
  const idx = [];
  for (let i = 0; i < as.length - 1; i += 1) for (let j = 0; j < w - 1; j += 1) { const a = i * w + j; const b = a + w; if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('normal', new BufferAttribute(nor, 3));
  g.setAttribute('uv', new BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _p = new Vector3();
const _s = new Vector3();
const steps = (n, a = 0, b = 1) => Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n);

/** A cuff, molded: a soft ring round the y axis with fat ribs, tight where they meet. */
function ribs(R, r, count, { tall = 1, deep = 0.15, fine = cut(6, 4), round = cut(12, 8) } = {}) {
  return sheet((a, b, o) => {
    const u = a * TAU;
    const v = b * TAU;
    const k = r * (1 - deep * (1 - Math.abs(Math.sin((u * count) / 2)) ** 0.55));
    const d = R + k * Math.cos(v);
    return o.set(d * Math.cos(u), k * tall * Math.sin(v), d * Math.sin(u));
  }, steps(count * fine), steps(round), true);
}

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
  const geo = new ExtrudeGeometry(logoShapes(), { depth: 26, bevelEnabled: true, bevelSize: 9, bevelThickness: 14, bevelSegments: 3, curveSegments: 4 });
  const m = new Mesh(geo, mats.mark);
  m.scale.setScalar(height / LOGO_H);
  m.receiveShadow = true;
  return m;
}

/* ——— The mane: two rings of aperture blades ——— */
export const N = 9;

/** One blade. It hangs from its pivot at the origin and sweeps up to a soft point. */
function bladeShape(w, L, lean) {
  const s = new Shape();
  s.moveTo(w * 0.3, -0.02);
  s.bezierCurveTo(w * 1.0, L * 0.26, w * 0.62 + lean * 0.2, L * 0.86, lean + 0.06, L * 0.985);
  s.quadraticCurveTo(lean - 0.03, L * 1.02, lean - 0.02, L * 0.92);
  s.bezierCurveTo(-w * 0.12 + lean * 0.2, L * 0.66, -w * 0.46, L * 0.4, -w * 0.4, 0.02);
  s.quadraticCurveTo(0, -0.1, w * 0.3, -0.02);
  return s;
}
/** The bright edge a real blade has where it was cut. */
function bladeEdge(w, L, lean, r, z, from, to) {
  const pts = bladeShape(w * 0.99, L * 0.995, lean).getPoints(18).slice(from, to).map((p) => new Vector3(p.x, p.y, z));
  const n = cut(40, 26);
  const R = cut(8, 6);
  const tube = new TubeGeometry(new CatmullRomCurve3(pts), n, r, R);
  // Both ends run out into the blade, so no cut end shows
  const P = tube.attributes.position;
  const path = new CatmullRomCurve3(pts);
  for (let i = 0; i <= n; i += 1) {
    const k = Math.min(1, Math.min(i, n - i) / 4);
    const thin = Math.sqrt(1 - (1 - k) ** 2);
    path.getPointAt(i / n, _p);
    for (let j = 0; j <= R; j += 1) { const v = i * (R + 1) + j; P.setXYZ(v, _p.x + (P.getX(v) - _p.x) * thin, _p.y + (P.getY(v) - _p.y) * thin, _p.z + (P.getZ(v) - _p.z) * thin); }
  }
  return tube;
}

export class Mane {
  constructor(mats) {
    this.group = new Group();
    this.R = 1.07;
    const plate = (shape, depth, bevel, side) => smooth(new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: side, bevelThickness: bevel, bevelSegments: cut(6, 4), curveSegments: cut(14, 12) }), 0.8);
    const many = (geo, mat) => { const m = new InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = mat !== mats.gold; m.receiveShadow = mat === mats.petal; m.frustumCulled = false; this.group.add(m); return m; };
    const steel = plate(bladeShape(0.97, 1.22, -0.42), 0.012, 0.055, 0.045);
    const [outer, inner] = [bladeEdge(1.055, 1.27, -0.435, 0.03, 0.02, 3, 36), bladeEdge(1.02, 1.25, -0.42, 0.016, 0.02, 36, 49)];
    const rest = new Matrix4().compose(_p.set(this.R, 0, 0), _qa.setFromAxisAngle(_z, 0.72 - Math.PI / 2).multiply(_q.setFromEuler(_e.set(-0.16, 0.2, 0))), _s.set(0.9, 0.86, 1));
    [steel, outer, inner].forEach((geo) => trimmed(geo, rest));
    bladed(steel);
    this.front = many(steel, mats.blade);
    this.edge = many(outer, mats.gold);
    this.cut = many(inner, mats.gold);
    this.back = many(plate(bladeShape(1.08, 1.335, -0.46), 0.05, 0.075, 0.08), mats.petal);
  }

  /**
   * shut: 0 a mane, 1 a closed shutter. flare: how proud it stands, 1 at rest. spin: turned as one, in radians.
   * z: where the front ring sits. ripple(i): a little extra turn for each blade, so they never move as one plate.
   */
  set(shut, flare, spin, z, ripple) {
    const { R } = this;
    const k = shut * shut * (3 - 2 * shut);
    for (let i = 0; i < N; i += 1) {
      const w = ripple ? ripple(i) : 0;
      // The front ring closes over the face, the way a real iris does: every blade turns on its own pin.
      const a = (i / N) * TAU + spin + k * 0.9;
      const turn = 0.72 - (flare - 1) * 1.3 + w * (1 - k) + k * 1.92;
      _p.set(Math.cos(a) * R, Math.sin(a) * R, z + k * 0.03);
      _q.setFromEuler(_e.set(-0.16 * (1 - k) - (flare - 1) * 0.35 * (1 - k) + 0.1 * k, 0.2 + 0.1 * k, 0));
      const g = _qa.setFromAxisAngle(_z, a + turn - Math.PI / 2).multiply(_q);
      const f = (1 - k) * (0.86 + (flare - 1) * 0.5) + k * 0.77;
      _s.set((1 - k) * 0.9 + k * 1.25, f, 1);
      _m.compose(_p, g, _s);
      this.front.setMatrixAt(i, _m);
      // Shut, the gold line of each blade rides up onto the one beside it, so the spiral shows.
      _p.z += k * 0.062;
      this.cut.setMatrixAt(i, _m.compose(_p, g, _s));
      _p.z -= k * 0.062;
      // The outer edge tucks under its neighbour as the shutter closes.
      _p.z -= k * 0.06;
      this.edge.setMatrixAt(i, _m.compose(_p, g, _s));
      // The big soft ring behind follows a beat later and half a step round.
      const b = ((i - 0.16) / N) * TAU + spin - k * 0.1;
      const bt = 0.66 - (flare - 1) * 1.45 + w * 1.3;
      _p.set(Math.cos(b) * R * 0.98, Math.sin(b) * R * 0.98, -0.2);
      _q.setFromEuler(_e.set(-0.2 - (flare - 1) * 0.5, 0.2, 0));
      _qa.setFromAxisAngle(_z, b + bt - Math.PI / 2).multiply(_q);
      const l = 0.96 + (flare - 1) * 0.55 - k * 0.12;
      _s.set(0.98, l, 1);
      _m.compose(_p, _qa, _s);
      this.back.setMatrixAt(i, _m);
    }
    this.front.instanceMatrix.needsUpdate = true;
    this.edge.instanceMatrix.needsUpdate = true;
    this.cut.instanceMatrix.needsUpdate = true;
    this.back.instanceMatrix.needsUpdate = true;
  }
}
const _qa = new Quaternion();
const _z = new Vector3(0, 0, 1);

/** The lens barrel the blades are pinned in. It slides forward when they shut. */
export function barrel(mats) {
  const g = new Group();
  // A soft roll, a tight groove behind it, and a second roll
  const roll = (r, y, w, h, from, to, n) => Array.from({ length: n + 1 }, (_, i) => { const t = from + ((to - from) * i) / n; return new Vector2(r + Math.sign(Math.cos(t)) * Math.abs(Math.cos(t)) ** 0.8 * w, y + Math.sign(Math.sin(t)) * Math.abs(Math.sin(t)) ** 0.8 * h); });
  const p = [new Vector2(0.965, -0.3), new Vector2(0.965, 0.0), ...roll(1.055, 0.005, 0.09, 0.082, Math.PI, -0.32 * Math.PI, cut(26, 13)), ...roll(1.05, -0.145, 0.09, 0.055, 0.32 * Math.PI, -0.5 * Math.PI, cut(14, 6)), new Vector2(1.05, -0.3)].reverse();
  const ring = mesh(smooth(new LatheGeometry(p, cut(90, 72)), 1.1), mats.barrel, g, null, [Math.PI / 2, 0, 0]);
  ring.receiveShadow = true;
  // The dark seat behind his face, so nothing shows through round the edge of it
  mesh(new RingGeometry(0.9, 0.99, 90), mats.barrel, g, [0, 0, -0.012]);
  mesh(new TorusGeometry(0.982, 0.034, cut(14, 8), cut(90, 72)), mats.gold, g, [0, 0, 0.058]);
  return { group: g };
}

/* ——— The face ——— */
/** The front of the face: round from the front, flat like a lens from the side, with a soft jaw. */
const FX = 0.948;
const FY = 0.936;
function surface(x, y) {
  const q = Math.min(1, Math.hypot(x / FX, y / FY));
  return 0.78 * Math.pow(1 - q ** 3, 1 / 2.3) + 0.13 * Math.exp(-((x / 0.5) ** 2) - ((y + 0.36) / 0.34) ** 2);
}
export class Mouth {
  constructor(mats) {
    this.group = new Group();
    this.U = 26;
    const grid = (rows, mat) => {
      const g = new BufferGeometry();
      const cols = this.U + 1;
      g.setAttribute('position', new BufferAttribute(new Float32Array(cols * (rows + 1) * 3), 3));
      const idx = [];
      for (let r = 0; r < rows; r += 1) for (let c = 0; c < this.U; c += 1) { const a = r * cols + c; idx.push(a, a + cols, a + 1, a + 1, a + cols, a + cols + 1); }
      g.setIndex(idx);
      const uv = new Float32Array(cols * (rows + 1) * 2);
      for (let r = 0; r <= rows; r += 1) for (let c = 0; c < cols; c += 1) { uv[(r * cols + c) * 2] = c / this.U; uv[(r * cols + c) * 2 + 1] = r / rows; }
      g.setAttribute('uv', new BufferAttribute(uv, 2));
      const m = new Mesh(g, mat);
      m.frustumCulled = false;
      this.group.add(m);
      return { g, rows, m };
    };
    this.inside = grid(8, mats.mouth);
    this.tongue = grid(6, mats.tongue);
    this.teeth = grid(4, mats.tooth);
    // The mouth goes in. This sheet lies over it and cuts the hole it is seen through; it is never seen itself.
    this.hole = grid(8, new MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: ReplaceStencilOp }));
    this.hole.m.renderOrder = -3;
    this.lip = new Bendy(mats.line, this.U, 8, () => 0.026, this.group);
    this.low = new Bendy(mats.line, this.U, 8, () => 0.02, this.group);
    const root = [new Vector2(0, -0.034), new Vector2(0.03, -0.03), new Vector2(0.046, -0.02)];
    this.fangs = [0, 1].map(() => { const h = new Group(); const t = mesh(smooth(new LatheGeometry(root.concat(Array.from({ length: 13 }, (_, i) => { const q = (i / 12) * Math.PI * 0.5; return new Vector2(Math.max(0, 0.056 * Math.cos(q) ** 0.8), -0.02 + 0.135 * Math.sin(q)); })), 24), 2), mats.tooth, h); t.scale.z = 0.62; this.group.add(h); return h; });
    this.key = '';
  }

  /** On the face's own surface, a hair in front of it. */
  on(x, y, out) { return surface(x, y) + out; }

  /** How far in the mouth goes at a spot: nothing at the lips, most in the middle. */
  deep(X) {
    const u = X / this.W;
    return Math.min(1, this.o * 1.6) * 0.3 * Math.sqrt(Math.max(0, 1 - u * u));
  }

  fill(part, x, top, bottom, out, bulge = 0, into = 0, back = 0) {
    const p = part.g.attributes.position;
    let n = 0;
    for (let r = 0; r <= part.rows; r += 1) {
      const f = r / part.rows;
      for (let c = 0; c <= this.U; c += 1) {
        const u = (c / this.U) * 2 - 1;
        const X = x(u);
        const y = top(u) + (bottom(u) - top(u)) * f;
        let z = out + bulge * Math.sin(Math.PI * f) * Math.sqrt(Math.max(0, 1 - u * u));
        if (into) z -= this.deep(X) * into * (part === this.inside ? Math.sin(Math.PI * f) ** 0.6 : 1) + back;
        p.setXYZ(n, X, y, this.on(X, y, z));
        n += 1;
      }
    }
    p.needsUpdate = true;
    part.g.computeVertexNormals();
  }

  /** open 0 to 1, smile -1 to 1, wide 0.4 (an "ooh") to 1.2 (a grin), skew lifts one corner. */
  set(open, smile, wide, skew) {
    const o = Math.max(0, Math.min(1.15, open));
    const key = `${o.toFixed(3)} ${smile.toFixed(3)} ${wide.toFixed(3)} ${skew.toFixed(3)}`;
    if (key === this.key) return;
    this.key = key;
    const W = 0.53 * wide;
    this.W = W;
    this.o = o;
    const y0 = -0.31 - 0.05 * Math.max(0, smile);
    const edge = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.62);
    const x = (u) => u * W;
    const up = (u) => y0 + smile * 0.2 * wide * u * u + skew * 0.07 * u - 0.012 * (1 - u * u);
    const drop = 0.44 * o;
    const down = (u) => up(u) - drop * edge(u) * (1 - 0.12 * Math.max(0, -smile));
    const wideOpen = o > 0.03;
    this.inside.m.visible = this.low.mesh.visible = wideOpen;
    this.hole.m.visible = wideOpen;
    this.tongue.m.visible = o > 0.2;
    this.teeth.m.visible = o > 0.12 && wide > 0.6;
    if (wideOpen) {
      this.fill(this.hole, x, up, down, 0.002);
      this.fill(this.inside, x, up, down, 0, 0, 1);
      if (o > 0.2) {
        const tx = (u) => u * W * 0.62;
        const lift = (u) => { const v = u * 0.62; return down(v) + 0.02; };
        this.fill(this.tongue, tx, (u) => lift(u) + Math.min(0.2, drop * 0.46) * Math.pow(Math.max(0, 1 - u * u), 0.6), lift, 0.012, 0.03, 0.42, 0.02);
      }
      if (this.teeth.m.visible) {
        const tw = 0.56;
        this.fill(this.teeth, (u) => x(u * tw), (u) => up(u * tw) - 0.006, (u) => up(u * tw) - Math.min(0.105, drop * 0.36) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5), 0.014, 0.012, 0.001, 0.05);
      }
    }
    const line = (fn, b) => { for (let i = 0; i <= this.U; i += 1) { const u = (i / this.U) * 2 - 1; const X = x(u); const Y = fn(u); b.point(i, X, Y, this.on(X, Y, 0.012)); } b.done(); };
    line(up, this.lip);
    if (wideOpen) line(down, this.low);
    // Two small fangs from below. They show even with the mouth shut. With it open they grow from behind the lip, and
    // never taller than the gap they stand in.
    const inside = Math.max(0, Math.min(1, (o - 0.03) / 0.2));
    this.fangs.forEach((f, i) => {
      const u = (i ? 1 : -1) * 0.66;
      const X = x(u);
      const at = (wideOpen ? down(u) : up(u)) + inside * 0.016 - 0.012;
      f.scale.y = inside ? 1 - inside * (1 - Math.max(0.45, Math.min(1, ((up(u) - down(u)) * 0.6) / 0.115))) : 1;
      f.position.set(X, at, this.on(X, at, 0.02 - inside * 0.085));
      f.rotation.set(-0.12, 0, (i ? 1 : -1) * 0.12);
    });
  }
}

function eyelids(mats, g, r) {
  const lids = new Group();
  g.add(lids);
  const half = new SphereGeometry(r * 1.1, 36, 16, 0, TAU, 0, Math.PI / 2);
  const lid = (lash) => { const h = new Group(); mesh(half, mats.fur, h); const rim = mesh(new TorusGeometry(r * 1.1, 0.024, 12, 44, Math.PI), lash ? mats.line : mats.fur, h, null, [Math.PI / 2, 0, 0]); rim.scale.z = 1.3; lids.add(h); return h; };
  const upper = lid(true);
  const lower = lid(false);
  return { lids, upper, lower };
}

/**
 * His eye: one ball. Where he looks and how wide his pupil is are settings on its material.
 * @returns {any}
 */
function eyeball(mats) {
  const g = new Group();
  const r = 0.345;
  const material = eyeMaterial();
  const look = new Group();
  const [pupil, glint, glint2] = [new Group(), new Group(), new Group()];
  look.add(pupil);
  g.add(look, glint, glint2);
  material.userData.eye.uLook.value = look.matrix;
  const ball = new Mesh(new SphereGeometry(r * 1.01, 40, 28), material);
  ball.receiveShadow = true;
  g.add(ball);
  return { group: g, look, pupil, glint, glint2, ball, eye: material.userData.eye, ...eyelids(mats, g, r) };
}

export function face(mats) {
  const g = new Group();
  const shell = new SphereGeometry(1, 72, 56);
  shell.rotateX(Math.PI / 2);
  const sp = shell.attributes.position;
  for (let i = 0; i < sp.count; i += 1) {
    const x = sp.getX(i) * FX;
    const y = sp.getY(i) * FY;
    sp.setXYZ(i, x, y, sp.getZ(i) >= 0 ? surface(x, y) : sp.getZ(i) * 0.7);
  }
  shell.computeVertexNormals();
  mesh(shell, mats.skin, g);
  const eyes = [-1, 1].map((side) => {
    const e = eyeball(mats);
    e.group.position.set(side * 0.325, 0.25, 0.63);
    e.group.rotation.y = side * 0.14;
    e.group.scale.set(1, 1.1, 0.82);
    g.add(e.group);
    return e;
  });
  const brows = [-1, 1].map((side) => {
    const h = new Group();
    h.position.set(side * 0.34, 0.7, 0.74);
    const pts = [[-0.17, -0.02, -0.05], [-0.06, 0.012, 0.01], [0.06, 0.012, 0.01], [0.17, -0.02, -0.05]].map((p) => new Vector3(...p));
    mesh(new TubeGeometry(new CatmullRomCurve3(pts), 18, 0.078, 14), mats.brow, h);
    [pts[0], pts[3]].forEach((q) => mesh(new SphereGeometry(0.078, 16, 12), mats.brow, h, [q.x, q.y, q.z]));
    g.add(h);
    return h;
  });
  // A play button for a nose
  const tri = new Shape();
  const R = 0.15;
  const at = (a, r) => [Math.sin(a) * r, Math.cos(a) * r];
  const corners = [Math.PI / 3, Math.PI, -Math.PI / 3].map((a) => at(a, R));
  const mid = (p, q, k) => [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k];
  corners.forEach((c, i) => { const n = corners[(i + 1) % 3]; const p = corners[(i + 2) % 3]; const a = mid(c, p, 0.3); const b = mid(c, n, 0.3); if (!i) tri.moveTo(a[0], a[1]); else tri.lineTo(a[0], a[1]); tri.quadraticCurveTo(c[0], c[1], b[0], b[1]); });
  tri.closePath();
  const nose = mesh(smooth(new ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.075, bevelSegments: 8, curveSegments: 14 }), 1.2), mats.nose, g);
  nose.scale.set(0.86, 0.68, 0.9);
  const mouth = new Mouth(mats);
  g.add(mouth.group);
  // Freckles, three a side, like the dots on a focus ring
  const dots = new Group();
  [-1, 1].forEach((s) => [[0.62, -0.1], [0.71, -0.17], [0.64, -0.24]].forEach(([x, y]) => { const m = new Mesh(new SphereGeometry(0.02, 10, 8), mats.line); m.userData.at = [s * x, y]; dots.add(m); }));
  g.add(dots);
  // Shades, for people who like them
  const shades = new Group();
  [-1, 1].forEach((s) => {
    const l = new Shape();
    l.moveTo(-0.27, 0.17); l.quadraticCurveTo(0, 0.23, 0.27, 0.17); l.bezierCurveTo(0.33, -0.02, 0.2, -0.27, 0.02, -0.27); l.bezierCurveTo(-0.2, -0.27, -0.33, -0.04, -0.27, 0.17);
    const m = mesh(smooth(new ExtrudeGeometry(l, { depth: 0.02, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 16 }), 0.9), mats.lens, shades, [s * 0.35, 0.25, 0], [0, s * 0.2, 0]);
    bowed(m.geometry);
    m.scale.x = s;
    const rim = new TubeGeometry(new CatmullRomCurve3(l.getPoints(14).map((p) => new Vector3(p.x * 1.05, p.y * 1.05, 0.02)), true), 60, 0.022, 8, true);
    mesh(rim, mats.gold, shades, [s * 0.35, 0.25, 0], [0, s * 0.2, 0]).scale.x = s;
    mesh(new CylinderGeometry(0.022, 0.022, 0.6, 10), mats.gold, shades, [s * 0.74, 0.34, -0.3], [Math.PI / 2, 0, s * 0.28]);
  });
  mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.1, 0.27, 0.06), new Vector3(0, 0.31, 0.08), new Vector3(0.1, 0.27, 0.06)]), 14, 0.024, 8), mats.gold, shades);
  shades.scale.setScalar(1.12);
  shades.position.set(0, -0.03, 0.96);
  shades.visible = false;
  g.add(shades);
  nose.position.set(0, -0.13, surface(0, -0.13) - 0.02);
  nose.rotation.x = -0.04;
  dots.children.forEach((d) => { const [x, y] = d.userData.at; d.position.set(x, y, surface(x, y)); });
  return { group: g, eyes, brows, nose, mouth, shades };
}

/* ——— Soft limbs: one skin that bends, no joints to come apart ——— */
export class Bendy {
  constructor(mat, rings, sides, radius, parent) {
    this.rings = rings;
    this.sides = sides;
    this.r = Array.from({ length: rings + 1 }, (_, i) => radius(i / rings));
    this.pts = Array.from({ length: rings + 1 }, () => new Vector3());
    const g = new BufferGeometry();
    const count = (rings + 1) * (sides + 1) + 2;
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3).setUsage(DynamicDrawUsage));
    const uv = new Float32Array(count * 2);
    const idx = [];
    for (let i = 0; i <= rings; i += 1) for (let j = 0; j <= sides; j += 1) { const n = i * (sides + 1) + j; uv[n * 2] = (j / sides) * 2; uv[n * 2 + 1] = i / rings; }
    for (let i = 0; i < rings; i += 1) for (let j = 0; j < sides; j += 1) { const a = i * (sides + 1) + j; const b = a + sides + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const c0 = count - 2;
    const c1 = count - 1;
    for (let j = 0; j < sides; j += 1) { idx.push(c0, j + 1, j); const k = rings * (sides + 1); idx.push(c1, k + j, k + j + 1); }
    g.setAttribute('uv', new BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.geo = g;
    this.mesh = new Mesh(g, mat);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    if (parent) parent.add(this.mesh);
    this.n = new Vector3();
    this.fat = 1;
  }

  point(i, x, y, z) { this.pts[i].set(x, y, z); }

  /** Carries one frame along the line without twisting it, then wraps the skin round. */
  done() {
    const { pts, rings, sides, n } = this;
    const P = this.geo.attributes.position;
    const Q = this.geo.attributes.normal;
    n.set(0.31, 0.12, 0.94);
    for (let i = 0; i <= rings; i += 1) {
      _t.copy(pts[Math.min(rings, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
      n.addScaledVector(_t, -n.dot(_t));
      if (n.lengthSq() < 1e-6) n.set(_t.y, -_t.x, 0.01);
      n.normalize();
      _b.crossVectors(_t, n);
      const r = this.r[i] * this.fat;
      for (let j = 0; j <= sides; j += 1) {
        const a = (j / sides) * TAU;
        const c = Math.cos(a);
        const s = Math.sin(a);
        const x = n.x * c + _b.x * s;
        const y = n.y * c + _b.y * s;
        const z = n.z * c + _b.z * s;
        const k = i * (sides + 1) + j;
        P.setXYZ(k, pts[i].x + x * r, pts[i].y + y * r, pts[i].z + z * r);
        Q.setXYZ(k, x, y, z);
      }
    }
    const e = P.count - 2;
    P.setXYZ(e, pts[0].x, pts[0].y, pts[0].z);
    P.setXYZ(e + 1, pts[rings].x, pts[rings].y, pts[rings].z);
    _t.copy(pts[0]).sub(pts[1]).normalize();
    Q.setXYZ(e, _t.x, _t.y, _t.z);
    _t.copy(pts[rings]).sub(pts[rings - 1]).normalize();
    Q.setXYZ(e + 1, _t.x, _t.y, _t.z);
    P.needsUpdate = Q.needsUpdate = true;
  }
}
const _t = new Vector3();
const _b = new Vector3();

/* ——— Body: a crew jacket, with the things a crew carries ——— */
export function torso(mats) {
  const g = new Group();
  const p = [[0, -0.12], [0.34, -0.12], [0.56, -0.06], [0.655, 0.06], [0.7, 0.26], [0.69, 0.48], [0.62, 0.74], [0.5, 0.96], [0.36, 1.1], [0.2, 1.17], [0, 1.18]].map(([x, y]) => new Vector2(x, y));
  const line = new CatmullRomCurve3(p.map((v) => new Vector3(v.x, v.y, 0))).getPoints(44).map((v) => new Vector2(Math.max(0, v.x), v.y));
  const coat = mesh(new LatheGeometry(line, cut(56, 44)), mats.jacket, g);
  coat.scale.z = 0.88;
  // Round shoulders, where the sleeves go in
  [-1, 1].forEach((k) => mesh(new SphereGeometry(0.246, cut(28, 20), cut(20, 14)), mats.jacket, g, [k * 0.512, 0.86, 0.035]));
  // Shorts under the hem
  const seat = mesh(new SphereGeometry(0.6, cut(40, 28), cut(24, 14)), mats.pants, g, [0, -0.02, 0]);
  seat.scale.set(1, 0.52, 0.9);
  const hem = mesh(ribs(0.625, 0.088, 46, { tall: 1.15 }), mats.trim, g, [0, 0.03, 0]);
  hem.scale.set(1, 1, 0.89);
  const collar = mesh(ribs(0.4, 0.122, 30), mats.trim, g, [0, 1.02, 0.02], [0.12, 0, 0]);
  collar.scale.set(1, 1, 0.92);
  // The lining, so no jacket shows inside the collar
  mesh(new SphereGeometry(0.43, cut(32, 20), cut(16, 10)), mats.dark, g, [0, 1.0, 0]).scale.set(1, 0.5, 0.92);
  // Zip
  const front = (y) => { let k = 0; while (k < line.length - 2 && line[k + 1].y < y) k += 1; const f = (y - line[k].y) / Math.max(1e-4, line[k + 1].y - line[k].y); return (line[k].x + (line[k + 1].x - line[k].x) * f) * 0.88; };
  // The jacket's front at a height, a little to the side of the middle
  const at = (x, y, out = 0) => { const z = front(y); const R = z / 0.88; return new Vector3(x, y, Math.sqrt(Math.max(0, R * R - x * x)) * 0.88 + out); };
  const up = steps(12, 0.06, 0.96);
  const tape = mesh(new TubeGeometry(new CatmullRomCurve3(up.map((y) => at(0, y, -0.022))), cut(30, 18), 0.052, cut(10, 8)), mats.dark, g);
  tape.receiveShadow = true;
  // The two edges of the front, rolled over and stitched down
  [-1, 1].forEach((k) => mesh(new TubeGeometry(new CatmullRomCurve3(up.map((y) => at(k * 0.078, y, -0.006))), cut(30, 18), 0.028, cut(10, 7)), mats.jacket, g));
  // Fat molded teeth, one side then the other
  const pitch = 0.041;
  for (let i = 0; i * pitch < 0.86; i += 1) {
    const y = 0.09 + i * pitch;
    const tooth = mesh(new RoundedBoxGeometry(0.066, 0.031, 0.04, cut(2, 1), 0.012), mats.zip, g);
    tooth.position.copy(at((i % 2 ? 1 : -1) * 0.014, y, 0.022));
    tooth.rotation.x = Math.atan2(front(y + 0.02) - front(y - 0.02), 0.04);
  }
  const pull = new Group();
  pull.position.copy(at(0, 0.8, 0.05));
  pull.rotation.x = Math.atan2(front(0.8) - front(0.62), 0.18);
  g.add(pull);
  mesh(new RoundedBoxGeometry(0.115, 0.1, 0.06, 3, 0.026), mats.gold, pull);
  const tag = new Shape();
  tag.absarc(0, -0.2, 0.052, Math.PI, 0); tag.lineTo(0.036, -0.02); tag.absarc(0, -0.02, 0.036, 0, Math.PI); tag.closePath();
  const eye = new Shape();
  eye.absarc(0, -0.195, 0.022, 0, TAU);
  tag.holes.push(eye);
  mesh(smooth(new ExtrudeGeometry(tag, { depth: 0.006, bevelEnabled: true, bevelSize: 0.009, bevelThickness: 0.011, bevelSegments: 3, curveSegments: 12 }), 0.9), mats.gold, pull, [0, -0.01, 0.034], [-0.12, 0, 0]);
  // The Cochran Films C on the chest
  const badge = logo(mats, 0.45);
  const [bp, k] = [badge.geometry.attributes.position, badge.scale.x];
  const [m0, mx, my, side] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  // Laid on the cloth, so it curves with his chest and touches it all over
  for (let i = 0; i < bp.count; i += 1) {
    const [x, y, z] = [0.335 + bp.getX(i) * k * 0.92, 0.6 + bp.getY(i) * k, bp.getZ(i) * k];
    m0.copy(at(x, y)); mx.copy(at(x + 0.01, y)).sub(m0); my.copy(at(x, y + 0.01)).sub(m0);
    side.crossVectors(mx, my).normalize();
    m0.addScaledVector(side, z * 0.62 + 0.004);
    bp.setXYZ(i, m0.x, m0.y, m0.z);
  }
  badge.scale.setScalar(1);
  badge.geometry.computeVertexNormals();
  g.add(badge);
  // Gaffer tape on a clip: every set runs on it
  const hang = new Group();
  hang.position.set(-0.52, 0.0, 0.42);
  g.add(hang);
  mesh(new TorusGeometry(0.06, 0.016, 8, 24), mats.gold, hang, [0, -0.04, 0]);
  const roll = new Group();
  roll.position.y = -0.09;
  hang.add(roll);
  const rp = [[0.1, -0.075], [0.2, -0.075], [0.215, -0.06], [0.215, 0.06], [0.2, 0.075], [0.1, 0.075], [0.09, 0.06], [0.09, -0.06], [0.1, -0.075]].map(([x, y]) => new Vector2(x, y));
  mesh(smooth(new LatheGeometry(rp, 44), 0.8), mats.dark, roll, [0, -0.19, 0], [Math.PI / 2, 0, 0]);
  mesh(new CylinderGeometry(0.098, 0.098, 0.13, 32, 1, true), mats.gold, roll, [0, -0.19, 0], [Math.PI / 2, 0, 0]);
  hang.rotation.y = -0.6;
  return { group: g, coat, hang };
}

/* ——— Paws ——— */
export function hand(all, mirror) {
  const { at, ...own } = all.paws[mirror ? 1 : 0];
  const mats = { ...all, ...own };
  const g = new Group();
  const inner = new Group();
  inner.scale.set(mirror ? -1.16 : 1.16, 1.16, 1.16);
  g.add(inner);
  mesh(ribs(0.17, 0.088, 20, { tall: 1.65, deep: 0.14 }), mats.trim, inner, [0, -0.02, 0]);
  const palm = mesh(new SphereGeometry(0.3, 32, 24), mats.fur, inner, [0, 0.27, 0]);
  palm.scale.set(1.06, 0.96, 0.78);
  // Soft pads on the palm side
  const pad = mesh(new SphereGeometry(0.15, 24, 16), mats.pad, inner, [-0.01, 0.23, 0.17]);
  pad.scale.set(1.15, 0.9, 0.5);
  const fingers = [];
  const f1 = new CapsuleGeometry(0.124, 0.09, 10, 20);
  const f2 = new CapsuleGeometry(0.122, 0.08, 10, 20);
  for (let i = 0; i < 3; i += 1) {
    const base = new Group();
    base.position.set(0.21 - i * 0.21, 0.43 - Math.abs(i - 0.9) * 0.03, 0.01);
    base.rotation.z = -(0.21 - i * 0.21) * 0.75;
    mesh(f1, mats.fur, base, [0, 0.07, 0]);
    const tip = new Group();
    tip.position.set(0, 0.15, 0);
    mesh(f2, mats.fur, tip, [0, 0.05, 0]);
    const bean = mesh(new SphereGeometry(0.07, 16, 12), mats.pad, tip, [0, 0.08, 0.1]);
    bean.scale.z = 0.5;
    base.add(tip);
    inner.add(base);
    fingers.push({ base, tip, z: base.rotation.z });
  }
  const thumb = new Group();
  thumb.position.set(0.21, 0.19, 0.06);
  mesh(new CapsuleGeometry(0.125, 0.12, 10, 20), mats.fur, thumb, [0, 0.09, 0]);
  const tip = new Group();
  tip.position.y = 0.18;
  mesh(new CapsuleGeometry(0.122, 0.08, 10, 20), mats.fur, tip, [0, 0.06, 0]);
  thumb.add(tip);
  inner.add(thumb);
  // Where every round piece is, for the skin that is drawn over them (real.js): the joint it hangs on, its two ends, how thick
  /** @type {[Group, number, number, number][]} */
  const round = [];
  fingers.forEach((f) => round.push([f.base, 0.07, 0.045, 0.124], [f.tip, 0.05, 0.04, 0.122]));
  round.push([thumb, 0.09, 0.06, 0.125], [tip, 0.06, 0.04, 0.122]);
  at.uPalm.value.copy(palm.scale).multiplyScalar(0.3);
  at.uPalmAt.value.copy(palm.position);
  const back = new Matrix4();
  /** After the scene's matrices are up to date. */
  const settle = (camera) => {
    back.copy(inner.matrixWorld).invert();
    at.uOut.value.multiplyMatrices(camera.matrixWorldInverse, inner.matrixWorld);
    at.uIn.value.copy(at.uOut.value).invert();
    round.forEach(([joint, y, h, r], i) => {
      _m.multiplyMatrices(back, joint.matrixWorld);
      _p.set(0, y - h, 0).applyMatrix4(_m); at.uA.value[i].set(_p.x, _p.y, _p.z, r);
      at.uB.value[i].set(0, y + h, 0).applyMatrix4(_m);
    });
  };
  return { group: g, fingers, thumb, thumbTip: tip, settle };
}

/* ——— Shoes: built the way a shoe is. A last, panels laid over it, and laces that hold them ——— */
/** The top of the shoe as one skin. t: how far round from the toe, v: 0 at the sole, 1 at the ankle. */
const LAST = (() => {
  const [B, T, P, Q, O] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  return (t, v, o) => {
    const c = Math.cos(t);
    const s = Math.sin(t);
    const f = (c * 0.5 + 0.5) ** 1.5;
    const w = (0.29 + 0.075 * (c * 0.5 + 0.5)) * 0.955;
    B.set(Math.sign(s) * Math.abs(s) ** 0.84 * w, 0.2, c * 0.497 + 0.17);
    T.set(s * 0.236, 0.6 - c * 0.004, -0.05 + c * 0.245);
    O.set(s, 0, c);
    P.copy(B).addScaledVector(O, 0.045 + f * 0.02); P.y += 0.17 + f * 0.13;
    Q.copy(T).addScaledVector(O, 0.05 + f * 0.16); Q.y += -0.11 - f * 0.03;
    const k = 1 - v;
    return o.set(0, 0, 0).addScaledVector(B, k * k * k).addScaledVector(P, 3 * k * k * v).addScaledVector(Q, 3 * k * v * v).addScaledVector(T, v * v * v);
  };
})();
const _la = new Vector3();
const _lb = new Vector3();
const _lc = new Vector3();
/** A little off that skin, the way a panel or a lace lies on it. */
const off = (t, v, h, o) => {
  LAST(t + 2e-3, v, _la).sub(LAST(t - 2e-3, v, _lc));
  LAST(t, Math.min(1, v + 2e-3), _lb).sub(LAST(t, Math.max(0, v - 2e-3), _lc));
  _la.cross(_lb).normalize();
  return LAST(t, v, o).addScaledVector(_la, h);
};
/** Where to take points so an edge comes out round and the middle stays light. w: how wide the edge is, 0 to 1. */
const rolled = (n, w, first = true, last = true) => { const e = [0, 0.12, 0.35, 0.65, 1]; return [...(first ? e.map((x) => x * w) : [0]), ...steps(n, first ? w : 0, last ? 1 - w : 1).slice(1, -1), ...(last ? e.map((x) => 1 - x * w).reverse() : [1])]; };
const edge = (x) => Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, Math.max(0, x))) ** 2));
const EYES = [0.58, 0.72, 0.86];
/** Where the side panel's front edge runs, from the sole up past the laces. */
const FRONT = (v) => 1.16 - 0.44 * Math.min(1, v / 0.6) ** 1.3 + 0.03 * Math.max(0, v - 0.6);

export function boot(mats) {
  const g = new Group();
  const outline = (k) => {
    // Seen from above: narrow heel, wide round toe
    const pts = [];
    for (let i = 0; i < 48; i += 1) {
      const a = (i / 48) * TAU;
      const z = Math.cos(a);
      const w = 0.29 + 0.075 * (z * 0.5 + 0.5);
      pts.push(new Vector2(Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.84) * w * k, (z * 0.52 + 0.17) * (1 + (k - 1) * 0.6)));
    }
    return new Shape(pts);
  };
  const slab = (k, y0, y1, mat, bevel) => { const geo = new ExtrudeGeometry(outline(k), { depth: y1 - y0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: cut(5, 4), curveSegments: 6 }); geo.rotateX(Math.PI / 2); mesh(smooth(geo, 0.9), mat, g, [0, y1 - bevel, 0]); };
  slab(1.0, 0, 0.095, mats.sole, 0.03);
  slab(1.02, 0.078, 0.245, mats.rubber, 0.042);
  // The skin of it
  mesh(sheet((a, b, o) => LAST(a * TAU, b, o), steps(cut(56, 40)), steps(cut(18, 12))), mats.white, g);
  // Sides and heel in one piece, over it
  const wide = 0.045;
  mesh(sheet((a, b, o) => { const f = FRONT(b); const t = f + (TAU - 2 * f) * a; const e = Math.min(a, 1 - a) / 0.012; return off(t, b, -0.012 + 0.034 * edge(e), o); }, rolled(cut(60, 40), 0.012), steps(cut(20, 14))), mats.suede, g);
  // Toe cap
  const cap = (t) => 0.42 * Math.sqrt(Math.max(0, 1 - (t / 1.2) ** 2)) + 0.004;
  mesh(sheet((a, b, o) => { const t = -1.17 + 2.34 * a; const v = cap(t) * b; return off(t, v, -0.012 + 0.036 * edge((1 - b) / wide), o); }, steps(cut(34, 28)), rolled(cut(9, 6), wide, false, true)), mats.white, g);
  // The tongue comes up out of the top, padded, under the laces
  const tongue = mesh(sheet((a, b, o) => {
    const x = a * 2 - 1;
    const v = 0.46 + b * 0.68;
    const e = Math.min(1 - Math.abs(x), (1 - b) * 1.7) / 0.34;
    const w = 0.6 - 0.02 * b;
    const lift = -0.012 + 0.046 * edge(e) * Math.min(1, b * 5);
    if (v <= 1) return off(x * w, v, lift, o);
    off(x * w, 1, lift, o);
    o.y += (v - 1) * 0.8; o.z += (v - 1) * 0.16;
    return o;
  }, rolled(cut(12, 8), 0.1), rolled(cut(12, 8), 0.12, false, true)), mats.white, g);
  tongue.receiveShadow = true;
  const back = mesh(sheet((a, b, o) => { const x = a * 2 - 1; off(x * 0.58, 1, -0.03, o); o.y += b * 0.105; o.z += b * 0.02; return o; }, steps(10), steps(3), true), mats.white, g);
  back.receiveShadow = true;
  // Laces: flat cord, through a metal eye on either side
  const [q1, q2] = [new Vector3(), new Vector3()];
  EYES.forEach((v) => {
    const f = FRONT(v) + 0.17;
    const n = 14;
    const pts = steps(n).map((a) => { const x = a * 2 - 1; const p = new Vector3(); off(x * f, v, 0.03 + 0.04 * (1 - Math.abs(x) ** 5), p); return p; });
    const cord = new TubeGeometry(new CatmullRomCurve3(pts), cut(24, 14), 0.037, cut(10, 8));
    mesh(cord, mats.lace, g);
    [-1, 1].forEach((k) => {
      off(k * f, v, 0.026, q1); off(k * f, v, 0.2, q2);
      const ring = mesh(new TorusGeometry(0.033, 0.011, cut(8, 5), cut(20, 12)), mats.gold, g);
      ring.position.copy(q1);
      ring.lookAt(q2);
    });
  });
  // The padded edge round the ankle, and the sock inside it
  const collar = mesh(new TorusGeometry(0.238, 0.046, cut(14, 9), cut(48, 32)), mats.suede, g, [0, 0.592, -0.05], [Math.PI / 2, 0, 0]);
  collar.scale.set(1, 1.05, 1.1);
  mesh(ribs(0.215, 0.082, 22, { tall: 1.25 }), mats.sock, g, [0, 0.68, -0.05]);
  // The loop you pull it on with
  const loop = steps(10).map((a) => { const t = a * Math.PI; return new Vector3(0, 0.42 + 0.27 * a - 0.0 + Math.sin(t) * 0.03, -0.318 - Math.sin(t) * 0.045 + a * 0.022); });
  const strap = mesh(new TubeGeometry(new CatmullRomCurve3(loop), 18, 0.02, 10), mats.gold, g);
  strap.scale.x = 2.5;
  if (detail.fine) {
    const thread = (list, mat) => list.forEach(([p, to]) => { const m = mesh(new CapsuleGeometry(0.0052, p.distanceTo(to) * 0.62, 3, 8), mat, g); m.position.copy(p).lerp(to, 0.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3().subVectors(to, p).normalize()); });
    const run = (at, n) => { const pts = steps(n).map((a) => at(a, new Vector3())); return pts.slice(0, -1).map((p, i) => [p, pts[i + 1]]); };
    [-1, 1].forEach((k) => { [0.055, 0.1].forEach((d) => thread(run((a, o) => off(k * (FRONT(a * 0.94) + d), a * 0.94, 0.0225, o), 26), mats.thread)); });
    thread(run((a, o) => { const t = -1.06 + 2.12 * a; return off(t, Math.max(0.02, cap(t) - 0.045), 0.0245, o); }, 44), mats.threadPale);
  }
  return g;
}

/* ——— The tail: a cable with a boom mic on the end, wind cover and all ——— */
export function mic(mats) {
  const g = new Group();
  mesh(new CylinderGeometry(0.1, 0.085, 0.16, 28), mats.dark, g, [0, 0.02, 0]);
  mesh(new TorusGeometry(0.1, 0.022, 10, 32), mats.gold, g, [0, 0.09, 0], [Math.PI / 2, 0, 0]);
  const core = mesh(new CapsuleGeometry(0.2, 0.3, 12, 28), mats.mic, g, [0, 0.42, 0]);
  core.castShadow = true;
  const cover = windscreen();
  cover.position.y = 0.42;
  g.add(cover);
  g.scale.setScalar(1.08);
  return g;
}
/* ——— Clapperboard ——— */
export function slate(mats) {
  const g = new Group();
  const board = mesh(new RoundedBoxGeometry(1.5, 1.0, 0.09, 4, 0.045), mats.dark, g);
  /** @type {Mesh<BufferGeometry, any>} */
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
  while (Math.max(...lines.map((l) => g.measureText(l).width)) > 1010 || size * lines.length * 1.02 > 390) { size -= 6; font(); }
  g.textBaseline = 'middle';
  const h = size * 1.0;
  lines.forEach((l, i) => {
    g.fillStyle = i === lines.length - 1 && lines.length > 1 ? GOLD : '#ffffff';
    g.fillText(l, 60, 222 + (i - (lines.length - 1) / 2) * h);
  });
  g.letterSpacing = '0px';
  g.strokeStyle = 'rgba(255,255,255,.28)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(60, 436); g.lineTo(1076, 436); g.moveTo(400, 436); g.lineTo(400, 604); g.moveTo(740, 436); g.lineTo(740, 604);
  g.stroke();
  const cell = (x, k, v) => {
    g.fillStyle = 'rgba(255,255,255,.62)';
    g.font = '700 36px Inter, sans-serif';
    g.fillText(k, x, 478);
    g.fillStyle = '#ffffff';
    g.font = '800 92px Poppins, Inter, sans-serif';
    g.fillText(v, x, 558);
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

