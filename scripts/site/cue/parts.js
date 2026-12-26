/**
 * Every shape Flare is made of. Flare is the Cochran Films character: a small film-set beast with a mane of real
 * aperture blades and a boom mic for a tail. Units: about 4.9 tall with the floor at y = 0.
 */
import {
  BufferAttribute, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, ConeGeometry, CylinderGeometry, DynamicDrawUsage, Euler, ExtrudeGeometry,
  Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, NotEqualStencilFunc, Quaternion, RepeatWrapping, ReplaceStencilOp, RingGeometry, Shape,
  SphereGeometry, SRGBColorSpace, TorusGeometry, TubeGeometry, Vector2, Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOGO_H, LOGO_PATH, LOGO_W } from './logo.js';
import { STUFF, bladed, bowed, eyeMaterial, surface as made, trimmed, windscreen } from './real.js';

export const GOLD = '#ffb200';

/** Shades a shape as one smooth piece, and keeps an edge only where two faces turn more than `turn` radians. */
const smooth = (geo, turn = 1) => toCreasedNormals(geo, turn);

/** The jackets a visitor can pick: cloth, trim. */
export const JACKETS = {
  cream: ['#fbeed6', '#1d1a1c'],
  black: ['#2a272b', '#ffb200'],
  gold: ['#ffb200', '#1d1a1c'],
  carpet: ['#c22f22', '#fbeed6'],
};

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


/**
 * The realistic surfaces (real.js). Every name is a label for what a piece is made of. weld.js reads it off, and nearly
 * all of him ends up drawn with one surface program.
 */
function realMaterials() {
  const one = made();
  // His face has a hole where his mouth is open (see Mouth).
  const skin = made('#ffffff', { stencilWrite: true, stencilFunc: NotEqualStencilFunc, stencilRef: 1 });
  const jacket = made(JACKETS.cream[0]);
  const trim = made(JACKETS.cream[1]);
  const own = { skin, jacket, trim };
  /** @type {Record<string, any>} */
  const mats = { real: true };
  const label = (stuff, material) => { const m = new MeshBasicMaterial(); m.userData = { stuff, material }; return m; };
  for (const [name, s] of Object.entries(STUFF)) mats[name] = label(s, own[name] || one);
  mats.skin = label({ ...STUFF.fur, name: 'skin' }, skin);
  mats.mic = mats.muzzle;
  mats.lens = new MeshPhysicalMaterial({ color: '#141215', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
  mats.family = (m) => (m.userData && m.userData.stuff ? { material: m.userData.material, stuff: m.userData.stuff } : null);
  let worn = 'cream';
  mats.wear = (name) => { const j = JACKETS[name] ? name : 'cream'; if (j === worn) return; worn = j; jacket.color.set(JACKETS[j][0]); trim.color.set(JACKETS[j][1]); };
  return mats;
}

/** @returns {Record<string, any>} */
export function materials(real) {
  if (real) return realMaterials();
  const bump = grain();
  // Clay and cloth are the plain kind of surface. Only what truly shines pays for a second coat.
  const clay = (color, extra) => new MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, bumpMap: bump, bumpScale: 0.45, ...extra });
  const shine = (color, extra) => new MeshPhysicalMaterial({ color, roughness: 0.4, clearcoat: 0.55, clearcoatRoughness: 0.28, ...extra });
  /** @type {Record<string, any>} */
  const mats = {
    fur: clay('#ffb910'),
    muzzle: clay('#ffeccb'),
    amber: clay('#dd7b00'),
    blade: shine('#2b272c', { roughness: 0.5, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
    barrel: shine('#19171a'),
    gold: shine(GOLD),
    jacket: clay(JACKETS.cream[0], { roughness: 0.78 }),
    trim: clay(JACKETS.cream[1], { roughness: 0.8 }),
    pants: clay('#262328', { roughness: 0.8 }),
    dark: clay('#1d1a1c'),
    white: clay('#fbf5ea'),
    mic: clay('#f1e6d1', { roughness: 0.95 }),
    pad: clay('#ef8a00'),
    eye: new MeshPhysicalMaterial({ color: '#fffdf8', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    iris: new MeshPhysicalMaterial({ color: '#c65f00', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    pupil: new MeshPhysicalMaterial({ color: '#0b090a', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    nose: new MeshPhysicalMaterial({ color: '#151214', roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }),
    lens: new MeshPhysicalMaterial({ color: '#141215', roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.5 }),
    mouth: new MeshStandardMaterial({ color: '#4a130c', roughness: 0.8, side: 2 }),
    tongue: new MeshStandardMaterial({ color: '#f0705a', roughness: 0.45, side: 2 }),
    tooth: new MeshStandardMaterial({ color: '#fffaf0', roughness: 0.25, side: 2 }),
    line: new MeshStandardMaterial({ color: '#2a1409', roughness: 0.7 }),
    glint: new MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
  };
  // Things that are made of something of their own in the realistic look, and are plain clay here
  Object.assign(mats, { skin: mats.fur, brow: mats.dark, petal: mats.amber, suede: mats.amber, rubber: mats.white, sole: mats.dark, sock: mats.white, lace: mats.dark, cable: mats.fur, zip: mats.gold, mark: mats.gold });
  /* Pieces that share a kind of surface are welded into one shape and keep their color on it (weld.js). */
  const kinds = [
    [clay('#ffffff', { vertexColors: true }), ['fur', 'muzzle', 'amber', 'white', 'dark', 'pad', 'pants', 'line']],
    [shine('#ffffff', { vertexColors: true }), ['gold', 'barrel']],
    [new MeshPhysicalMaterial({ vertexColors: true, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.06 }), ['eye', 'iris', 'pupil', 'nose']],
  ];
  const kin = new Map(kinds.flatMap(([material, names]) => /** @type {string[]} */ (names).map((n) => /** @type {[any, any]} */ ([mats[n], { material, color: mats[n].color }]))));
  mats.family = (m) => kin.get(m) || null;
  let worn = 'cream';
  mats.wear = (name) => { const j = JACKETS[name] ? name : 'cream'; if (j === worn) return; worn = j; mats.jacket.color.set(JACKETS[j][0]); mats.trim.color.set(JACKETS[j][1]); };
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
  const geo = new ExtrudeGeometry(logoShapes(), { depth: 30, bevelEnabled: true, bevelSize: 6, bevelThickness: 12, bevelSegments: 1, curveSegments: 4 });
  const m = new Mesh(geo, mats.mark);
  m.scale.setScalar(height / LOGO_H);
  m.receiveShadow = true;
  return m;
}

/* ——— The mane: two rings of aperture blades ——— */
export const N = 9;
const TAU = Math.PI * 2;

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
  return new TubeGeometry(new CatmullRomCurve3(pts), 40, r, 8);
}
const _m = new Matrix4();
const _q = new Quaternion();
const _e = new Euler();
const _p = new Vector3();
const _s = new Vector3();

export class Mane {
  constructor(mats) {
    this.group = new Group();
    this.R = 1.07;
    const plate = (shape, depth, bevel) => smooth(new ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 }), 0.8);
    const many = (geo, mat) => { const m = new InstancedMesh(geo, mat, N); m.instanceMatrix.setUsage(DynamicDrawUsage); m.castShadow = mat !== mats.gold; m.receiveShadow = mat === mats.petal; m.frustumCulled = false; this.group.add(m); return m; };
    const steel = plate(bladeShape(1.0, 1.24, -0.42), 0.025, 0.03);
    const [outer, inner] = [bladeEdge(1.05, 1.265, -0.435, 0.022, 0.045, 3, 36), bladeEdge(1.0, 1.24, -0.42, 0.012, 0.052, 36, 49)];
    if (mats.real) {
      const rest = new Matrix4().compose(_p.set(this.R, 0, 0), _qa.setFromAxisAngle(_z, 0.72 - Math.PI / 2).multiply(_q.setFromEuler(_e.set(-0.16, 0.2, 0))), _s.set(0.9, 0.86, 1));
      [steel, outer, inner].forEach((geo) => trimmed(geo, rest));
      bladed(steel);
    }
    this.front = many(steel, mats.blade);
    this.edge = many(outer, mats.gold);
    this.cut = many(inner, mats.gold);
    this.back = many(plate(bladeShape(1.12, 1.36, -0.46), 0.07, 0.06), mats.petal);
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
      this.cut.setMatrixAt(i, _m);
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
  const p = [[0.965, -0.3], [0.965, 0.02], [0.985, 0.06], [1.04, 0.07], [1.11, 0.05], [1.135, 0], [1.135, -0.05], [1.1, -0.07], [1.1, -0.1], [1.135, -0.12], [1.135, -0.17], [1.1, -0.19], [1.1, -0.3]].map(([r, y]) => new Vector2(r, y)).reverse();
  const ring = mesh(smooth(new LatheGeometry(p, 90), 0.7), mats.barrel, g, null, [Math.PI / 2, 0, 0]);
  ring.receiveShadow = true;
  // The dark seat behind his face, so nothing shows through round the edge of it
  if (mats.real) mesh(new RingGeometry(0.9, 0.99, 90), mats.barrel, g, [0, 0, -0.012]);
  mesh(new TorusGeometry(1.0, 0.016, 10, 90), mats.gold, g, [0, 0, mats.real ? 0.079 : 0.068]);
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
    this.real = !!mats.real;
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
    if (this.real) {
      // The realistic mouth goes in. This sheet lies over it and cuts the hole it is seen through; it is never seen itself.
      this.hole = grid(8, new MeshBasicMaterial({ colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: ReplaceStencilOp }));
      this.hole.m.renderOrder = -3;
    }
    this.lip = new Bendy(mats.line, this.U, 8, () => 0.026, this.group);
    this.low = new Bendy(mats.line, this.U, 8, () => 0.02, this.group);
    const root = this.real ? [new Vector2(0, -0.034), new Vector2(0.03, -0.03), new Vector2(0.046, -0.02)] : [];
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
    const real = this.real ? 1 : 0;
    const y0 = -0.31 - 0.05 * Math.max(0, smile);
    const edge = (u) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 2.6)), 0.62);
    const x = (u) => u * W;
    const up = (u) => y0 + smile * 0.2 * wide * u * u + skew * 0.07 * u - 0.012 * (1 - u * u);
    const drop = 0.44 * o;
    const down = (u) => up(u) - drop * edge(u) * (1 - 0.12 * Math.max(0, -smile));
    const wideOpen = o > 0.03;
    this.inside.m.visible = this.low.mesh.visible = wideOpen;
    if (real) { this.hole.m.visible = wideOpen; if (wideOpen) this.fill(this.hole, x, up, down, 0.002); }
    this.tongue.m.visible = o > 0.2;
    this.teeth.m.visible = o > 0.12 && wide > 0.6;
    if (wideOpen) {
      this.fill(this.inside, x, up, down, real ? 0 : 0.006, 0, real);
      if (o > 0.2) {
        const tx = (u) => u * W * 0.62;
        const lift = (u) => { const v = u * 0.62; return down(v) + 0.02; };
        this.fill(this.tongue, tx, (u) => lift(u) + Math.min(0.2, drop * 0.46) * Math.pow(Math.max(0, 1 - u * u), 0.6), lift, 0.012, 0.03, real * 0.42, 0.02);
      }
      if (this.teeth.m.visible) {
        const tw = 0.56;
        this.fill(this.teeth, (u) => x(u * tw), (u) => up(u * tw) - 0.006, (u) => up(u * tw) - Math.min(0.105, drop * 0.36) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 6)), 0.5), 0.014, 0.012, real * 0.001, 0.05);
      }
    }
    const line = (fn, b) => { for (let i = 0; i <= this.U; i += 1) { const u = (i / this.U) * 2 - 1; const X = x(u); const Y = fn(u); b.point(i, X, Y, this.on(X, Y, 0.012)); } b.done(); };
    line(up, this.lip);
    if (wideOpen) line(down, this.low);
    // Two small fangs from below. They show even with the mouth shut.
    // The realistic ones grow from behind the lip when the mouth is open, and never taller than the gap they stand in.
    const inside = real * Math.max(0, Math.min(1, (o - 0.03) / 0.2));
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

/** @returns {any} */
function eyeball(mats) {
  const g = new Group();
  const r = 0.345;
  if (mats.real) return glassEye(mats, g, r);
  const ball = mesh(new SphereGeometry(r, 40, 28), mats.eye, g);
  ball.castShadow = false;
  const look = new Group();
  g.add(look);
  const cap = (R, th, mat) => { const m = mesh(new SphereGeometry(R, 40, 14, 0, TAU, 0, th), mat, look, null, [Math.PI / 2, 0, 0]); m.castShadow = false; return m; };
  cap(r * 1.012, 0.72, mats.iris);
  const pupil = cap(r * 1.024, 0.6, mats.pupil);
  const glint = new Mesh(new SphereGeometry(0.07, 16, 12), mats.glint);
  glint.scale.z = 0.4;
  glint.position.set(0.1, 0.13, 0.33);
  const glint2 = new Mesh(new SphereGeometry(0.03, 12, 10), mats.glint);
  glint2.scale.z = 0.4;
  glint2.position.set(-0.085, -0.1, 0.342);
  g.add(glint, glint2);
  return { group: g, look, pupil, glint, glint2, ...eyelids(mats, g, r) };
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

/** The realistic eye: one ball. Where he looks and how wide his pupil is are settings on its material. */
function glassEye(mats, g, r) {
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
  if (!mats.real) {
    const shine = new Mesh(new SphereGeometry(0.03, 12, 10), mats.glint);
    shine.scale.set(1.7, 0.8, 0.3);
    shine.position.set(-0.05, 0.055, 0.125);
    nose.add(shine);
  }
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
    if (mats.real) bowed(m.geometry);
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
  const coat = mesh(new LatheGeometry(line, 56), mats.jacket, g);
  coat.scale.z = 0.88;
  // Shorts under the hem
  const seat = mesh(new SphereGeometry(0.6, 40, 24), mats.pants, g, [0, -0.02, 0]);
  seat.scale.set(1, 0.52, 0.9);
  const hem = mesh(new TorusGeometry(0.625, 0.085, 18, 64), mats.trim, g, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
  hem.scale.set(1, 0.89, 1.15);
  const collar = mesh(new TorusGeometry(0.4, 0.12, 18, 48), mats.trim, g, [0, 1.02, 0.02], [Math.PI / 2 + 0.12, 0, 0]);
  collar.scale.set(1, 0.92, 1);
  // The lining, so no jacket shows inside the collar
  if (mats.real) mesh(new SphereGeometry(0.43, 32, 16), mats.dark, g, [0, 1.0, 0]).scale.set(1, 0.5, 0.92);
  // Zip
  const front = (y) => { let k = 0; while (k < line.length - 2 && line[k + 1].y < y) k += 1; const f = (y - line[k].y) / Math.max(1e-4, line[k + 1].y - line[k].y); return (line[k].x + (line[k + 1].x - line[k].x) * f) * 0.88; };
  const zip = [0.06, 0.2, 0.36, 0.52, 0.68, 0.84, 0.95].map((y) => new Vector3(0, y, front(y) + 0.004));
  mesh(new TubeGeometry(new CatmullRomCurve3(zip), 30, 0.03, 10), mats.zip, g);
  mesh(new RoundedBoxGeometry(0.075, 0.13, 0.04, 3, 0.018), mats.gold, g, [0, 0.74, front(0.74) + 0.045], [0.35, 0, 0]);
  // The Cochran Films C on the chest
  const badge = logo(mats, 0.36);
  badge.position.set(0.3, 0.62, front(0.62) - 0.035);
  badge.rotation.set(-0.28, 0.46, 0);
  if (mats.real) badge.translateZ(0.03);
  g.add(badge);
  // Gaffer tape on a clip: every set runs on it
  const hang = new Group();
  hang.position.set(-0.52, 0.0, 0.42);
  g.add(hang);
  mesh(new TorusGeometry(0.06, 0.016, 8, 24), mats.gold, hang, [0, -0.04, 0]);
  const tape = new Group();
  tape.position.y = -0.09;
  hang.add(tape);
  const rp = [[0.1, -0.075], [0.2, -0.075], [0.215, -0.06], [0.215, 0.06], [0.2, 0.075], [0.1, 0.075], [0.09, 0.06], [0.09, -0.06], [0.1, -0.075]].map(([x, y]) => new Vector2(x, y));
  mesh(smooth(new LatheGeometry(rp, 44), 0.8), mats.dark, tape, [0, -0.19, 0], [Math.PI / 2, 0, 0]);
  mesh(new CylinderGeometry(0.098, 0.098, 0.13, 32, 1, true), mats.gold, tape, [0, -0.19, 0], [Math.PI / 2, 0, 0]);
  hang.rotation.y = -0.6;
  return { group: g, coat, hang };
}

/* ——— Paws ——— */
export function hand(mats, mirror) {
  const g = new Group();
  const inner = new Group();
  inner.scale.set(mirror ? -1.16 : 1.16, 1.16, 1.16);
  g.add(inner);
  const cuff = mesh(new TorusGeometry(0.17, 0.085, 16, 32), mats.trim, inner, [0, -0.02, 0], [Math.PI / 2, 0, 0]);
  cuff.scale.z = 1.7;
  const palm = mesh(new SphereGeometry(0.3, 32, 24), mats.fur, inner, [0, 0.27, 0]);
  palm.scale.set(1.08, 1, 0.78);
  // Soft pads on the palm side
  const pad = mesh(new SphereGeometry(0.15, 24, 16), mats.pad, inner, [-0.01, 0.23, 0.17]);
  pad.scale.set(1.15, 0.9, 0.5);
  const fingers = [];
  const f1 = new CapsuleGeometry(0.13, 0.08, 10, 20);
  const f2 = new CapsuleGeometry(0.128, 0.07, 10, 20);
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
  return { group: g, fingers, thumb, thumbTip: tip };
}

/* ——— Boots: big, round, scuffed on a hundred sets ——— */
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
  const slab = (k, y0, y1, mat, bevel) => { const geo = new ExtrudeGeometry(outline(k), { depth: y1 - y0 - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 6 }); geo.rotateX(Math.PI / 2); mesh(smooth(geo, 0.9), mat, g, [0, y1 - bevel, 0]); };
  slab(1.0, 0, 0.1, mats.sole, 0.035);
  slab(1.03, 0.07, 0.24, mats.rubber, 0.05);
  // Toe, vamp and shaft
  const toe = mesh(new SphereGeometry(0.37, 40, 28), mats.white, g, [0, 0.21, 0.335]);
  toe.scale.set(0.98, 0.86, 0.94);
  const flatten = (m) => { m.geometry = m.geometry.clone(); const q = m.geometry.attributes.position; const low = (0.14 - m.position.y) / m.scale.y; for (let i = 0; i < q.count; i += 1) if (q.getY(i) < low) q.setY(i, low); };
  flatten(toe);
  const mid = mesh(new SphereGeometry(0.36, 40, 28), mats.suede, g, [0, 0.27, 0.1]);
  mid.scale.set(1.0, 0.98, 1.12);
  flatten(mid);
  const heel = mesh(new SphereGeometry(0.31, 36, 24), mats.suede, g, [0, 0.27, -0.11]);
  heel.scale.set(1.02, 1.05, 0.95);
  flatten(heel);
  mesh(new CylinderGeometry(0.27, 0.3, 0.32, 40), mats.suede, g, [0, 0.5, -0.05]);
  const collar = mesh(new TorusGeometry(0.245, 0.085, 18, 44), mats.sock, g, [0, 0.66, -0.05], [Math.PI / 2, 0, 0]);
  collar.scale.z = 1.15;
  // The seam where the toe cap starts, and two fat laces
  const arc = (z, y, r, w, tilt, mat) => { const pts = []; for (let i = 0; i <= 14; i += 1) { const a = -1.15 + (i / 14) * 2.3; pts.push(new Vector3(Math.sin(a) * w, y + Math.cos(a) * w * 0.98, z - (1 - Math.cos(a)) * tilt)); } mesh(new TubeGeometry(new CatmullRomCurve3(pts), 26, r, 10), mat, g); [pts[0], pts[14]].forEach((q) => mesh(new SphereGeometry(r, 12, 10), mat, g, [q.x, q.y, q.z])); };
  arc(0.235, 0.24, 0.035, 0.352, 0.1, mats.lace);
  arc(0.135, 0.28, 0.038, 0.36, 0.05, mats.lace);
  arc(0.2, 0.44, 0.036, 0.265, 0.3, mats.lace);
  const tab = mesh(new RoundedBoxGeometry(0.1, 0.2, 0.05, 3, 0.022), mats.gold, g, [0, 0.62, -0.34]);
  tab.rotation.x = 0.08;
  return g;
}

/* ——— The tail: a cable with a boom mic on the end, wind cover and all ——— */
export function mic(mats) {
  const g = new Group();
  mesh(new CylinderGeometry(0.1, 0.085, 0.16, 28), mats.dark, g, [0, 0.02, 0]);
  mesh(new TorusGeometry(0.1, 0.022, 10, 32), mats.gold, g, [0, 0.09, 0], [Math.PI / 2, 0, 0]);
  const core = mesh(new CapsuleGeometry(0.2, 0.3, 12, 28), mats.mic, g, [0, 0.42, 0]);
  core.castShadow = true;
  if (mats.real) {
    const cover = windscreen();
    cover.position.y = 0.42;
    g.add(cover);
    g.scale.setScalar(1.08);
    return g;
  }
  // Fur: soft cones laid back along it
  const M = 520;
  const tuft = new ConeGeometry(0.05, 0.2, 5, 1);
  tuft.translate(0, 0.07, 0);
  const fur = new InstancedMesh(tuft, mats.mic, M);
  const up = new Vector3(0, 1, 0);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < M; i += 1) {
    const f = (i + 0.5) / M;
    const a = i * 2.39996;
    const y = -0.32 + f * 0.7;
    const r = Math.abs(y) > 0.15 ? Math.sqrt(Math.max(0, 0.04 - Math.pow(Math.abs(y) - 0.15, 2))) : 0.2;
    _p.set(Math.cos(a) * r, 0.42 + y, Math.sin(a) * r);
    _t.set(Math.cos(a) * (0.2 + r * 2.2), y > 0.15 ? (y - 0.15) * 7 - 0.7 : -0.8, Math.sin(a) * (0.2 + r * 2.2)).normalize();
    _t.x += (rnd() - 0.5) * 0.35; _t.y += (rnd() - 0.5) * 0.35; _t.z += (rnd() - 0.5) * 0.35;
    _q.setFromUnitVectors(up, _t.normalize());
    const k = 0.8 + rnd() * 0.45;
    fur.setMatrixAt(i, _m.compose(_p, _q, _s.set(k, k, k)));
    fur.setColorAt(i, _c.setScalar(0.86 + rnd() * 0.16));
  }
  fur.castShadow = true;
  fur.receiveShadow = true;
  g.add(fur);
  g.scale.setScalar(1.08);
  return g;
}
const _c = new Color();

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

