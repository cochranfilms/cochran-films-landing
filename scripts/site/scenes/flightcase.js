/**
 * The flight case. A road trunk rolls in, its latches snap, and the front swings up on gold light. Six pieces of gear sit
 * in cut foam. Pick one and it lifts out, turns in the light and does its job, while Flare beside it does the same thing
 * with the part of him that is made of it.
 */
import { BufferAttribute, BufferGeometry, CapsuleGeometry, Color, ConeGeometry, DirectionalLight, DoubleSide, ExtrudeGeometry, Group, HemisphereLight, InstancedMesh, LatheGeometry, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, Path, PerspectiveCamera, PlaneGeometry, PointLight, Quaternion, RingGeometry, Scene, ShaderMaterial, ShadowMaterial, Shape, SphereGeometry, Vector2, Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ball, box, brushed, FONT, grit, logo, paint, put, rod, type, weld } from './kit.js';
import { clamp, contact, dice, Mark, mix, smooth, tape } from './mark.js';

const CELL = 1.92;
const W = CELL * 3 + 0.62;
const H = CELL * 2 + 0.62;
const LIP = 0.36;
const FEET = 0.62;
const D = 2.1;
const TOP = FEET + LIP + H;
const ORDER = ['shutter', 'mic', 'play', 'focus', 'tape', 'clapper'];
const TAU = Math.PI * 2;
/** Past the end and back, the way a heavy lid settles. */
const settle = (t) => (t <= 0 ? 0 : 1 - Math.exp(-t * 4.6) * Math.cos(t * 7.4));

export default async function flightcase({ el, canvas, phone, env, wake, breath }) {
  await type();
  const stageBox = el.querySelector('.fl-case__stage');
  const host = el.querySelector('.cx-cue');
  const list = [...el.querySelectorAll('[data-gear]')];
  const next = dice(11);
  const scene = new Scene();
  const camera = new PerspectiveCamera(19, 1, 1, 60);
  const mark = new Mark({ el, canvas, camera });
  scene.environment = env;
  scene.environmentIntensity = 0.55;

  const key = new DirectionalLight('#fff4e2', 3.1);
  key.castShadow = true;
  key.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048);
  key.shadow.radius = 1.6;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  Object.assign(key.shadow.camera, { left: -7.5, right: 7.5, top: 6.5, bottom: -5.5, near: 2, far: 40 });
  const rim = new DirectionalLight('#ffbf3d', 1.6);
  rim.position.set(9, 6, -7);
  const cool = new DirectionalLight('#e8edff', 1.1);
  cool.position.set(-9, 5, -3);
  scene.add(key, key.target, rim, cool, new HemisphereLight('#ffffff', '#c9b48c', 1.15));

  /* ——— Surfaces ——— */
  const brush = brushed(next);
  const metal = new MeshStandardMaterial({ color: '#d9d5cd', metalness: 0.62, roughness: 0.5, roughnessMap: brush, bumpMap: brush, bumpScale: 0.5, envMapIntensity: 1.7 });
  const dark = new MeshStandardMaterial({ color: '#2b2824', metalness: 1, roughness: 0.42, roughnessMap: brush });
  const rubber = new MeshStandardMaterial({ color: '#141311', roughness: 0.86, bumpMap: grit(next, 0.5, [2, 2]), bumpScale: 0.5 });
  const goldMetal = new MeshStandardMaterial({ color: '#ffa200', metalness: 0.75, roughness: 0.3 });
  const scuffs = (g, w, h, n) => {
    for (let i = 0; i < n; i += 1) { const x = next() * w; const y = next() * h; const l = 8 + next() * 70; const a = (next() - 0.5) * 1.1; g.strokeStyle = `rgba(226,216,196,${0.04 + next() * 0.17})`; g.lineWidth = 0.6 + next() * 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    // Worn pale where it gets knocked: along the edges
    for (let i = 0; i < n; i += 1) { const side = Math.floor(next() * 4); const t = next(); const r = 3 + next() * 16; const x = side === 0 ? r * 0.3 : side === 1 ? w - r * 0.3 : t * w; const y = side === 2 ? r * 0.3 : side === 3 ? h - r * 0.3 : t * h; g.fillStyle = `rgba(214,202,178,${0.05 + next() * 0.13})`; g.beginPath(); g.ellipse(x, y, r, r * 0.45, next() * 3, 0, TAU); g.fill(); }
  };
  const plain = paint(512, 512, (g, w, h) => { g.fillStyle = '#1c1a17'; g.fillRect(0, 0, w, h); scuffs(g, w, h, 70); });
  const skin = new MeshStandardMaterial({ map: plain, roughness: 0.62, bumpMap: grit(next, 0.35, [7, 7]), bumpScale: 0.6 });
  const lidW = 1280;
  const lidH = Math.round((lidW * (H + 0.1)) / W);
  const front = paint(lidW, lidH, (g, w, h) => {
    g.fillStyle = '#1c1a17';
    g.fillRect(0, 0, w, h);
    const x = w * 0.085;
    const lw = h * 0.33;
    const lh = logo(g, x, h * 0.2, lw, '#ffa200');
    g.fillStyle = '#f7f1e4';
    g.font = `800 ${h * 0.186}px ${FONT}`;
    g.letterSpacing = `${-h * 0.0105}px`;
    g.fillText('Cochran', x + lw * 1.22, h * 0.2 + lh * 0.45);
    g.fillText('Films', x + lw * 1.22, h * 0.2 + lh * 0.92);
    // A strip of tape with his name on it, put on by hand
    g.save();
    g.translate(w * 0.7, h * 0.79);
    g.rotate(-0.045);
    g.fillStyle = '#ffa200';
    g.fillRect(-w * 0.185, -h * 0.075, w * 0.39, h * 0.15);
    g.fillStyle = '#17130b';
    g.letterSpacing = '0px';
    g.font = `800 ${h * 0.084}px ${FONT}`;
    g.textAlign = 'center';
    g.fillText('Flare’s gear', w * 0.01, h * 0.03);
    g.restore();
    // This way up
    g.fillStyle = 'rgba(247,241,228,.86)';
    for (const dx of [0, h * 0.13]) { const ax = x + dx; const ay = h * 0.86; g.beginPath(); g.moveTo(ax + h * 0.045, ay - h * 0.14); g.lineTo(ax + h * 0.09, ay - h * 0.075); g.lineTo(ax + h * 0.06, ay - h * 0.075); g.lineTo(ax + h * 0.06, ay); g.lineTo(ax + h * 0.03, ay); g.lineTo(ax + h * 0.03, ay - h * 0.075); g.lineTo(ax, ay - h * 0.075); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    scuffs(g, w, h, 150);
    // Paint lifted off where it was scraped
    for (let i = 0; i < 130; i += 1) { g.fillStyle = 'rgba(28,26,23,.8)'; g.fillRect(next() * w, next() * h, 2 + next() * 26, 0.6 + next() * 1.6); }
  });
  const face = new MeshStandardMaterial({ map: front, roughness: 0.6, bumpMap: grit(next, 0.35, [9, 6]), bumpScale: 0.6 });
  const foamGrit = grit(next, 1, [1.4, 1.4]);
  const foam = new MeshStandardMaterial({ color: '#2b2926', roughness: 1, bumpMap: foamGrit, bumpScale: 2.2 });
  const under = new MeshStandardMaterial({ color: '#ff9d0a', roughness: 1, bumpMap: foamGrit, bumpScale: 1.6, emissive: '#c25c00', emissiveIntensity: 0.12 });

  await breath();
  /* ——— The trunk ——— */
  const trunk = new Group();
  const shadowed = (m) => { m.castShadow = true; m.receiveShadow = true; return m; };
  const add = (to, geo, mat) => { const m = shadowed(new Mesh(geo, mat)); to.add(m); return m; };
  const mid = FEET + (TOP - FEET) / 2;
  const tall = TOP - FEET;
  add(trunk, weld([box(W, tall, 0.1, 0, mid, -D + 0.05), box(0.1, tall, D, -W / 2 + 0.05, mid, -D / 2), box(0.1, tall, D, W / 2 - 0.05, mid, -D / 2), box(W, 0.1, D, 0, TOP - 0.05, -D / 2), box(W, LIP, D, 0, FEET + LIP / 2, -D / 2)]), skin);
  const trims = [];
  const edge = 0.15;
  for (const z of [-0.02, -D + 0.02]) {
    trims.push(box(W + 0.06, edge, edge, 0, TOP, z), box(W + 0.06, edge, edge, 0, FEET, z));
    for (const s of [-1, 1]) { trims.push(box(edge, tall, edge, (s * W) / 2, mid, z)); for (const y of [TOP, FEET]) trims.push(ball(0.19, (s * W) / 2, y, z)); }
  }
  for (const s of [-1, 1]) trims.push(box(edge, edge, D, (s * W) / 2, TOP, -D / 2), box(edge, edge, D, (s * W) / 2, FEET, -D / 2));
  // The carry handle set into the side that faces us
  trims.push(box(0.04, 0.95, 1.05, -W / 2 - 0.02, mid, -D / 2), box(W, 0.07, 0.05, 0, FEET + LIP, 0.02));
  add(trunk, weld(trims), metal);
  add(trunk, weld([box(0.05, 0.72, 0.82, -W / 2 - 0.03, mid, -D / 2)]), rubber);
  add(trunk, weld([rod(0.05, 0.62, -W / 2 - 0.12, mid, -D / 2, Math.PI / 2)]), rubber);
  // Wheels
  const wheels = [];
  for (const sx of [-1, 1]) for (const z of [-0.36, -D + 0.36]) {
    const x = sx * (W / 2 - 0.5);
    add(trunk, weld([box(0.5, 0.05, 0.5, x, FEET - 0.03, z), box(0.05, 0.34, 0.2, x - 0.13, FEET - 0.2, z), box(0.05, 0.34, 0.2, x + 0.13, FEET - 0.2, z)].map((g) => g)), metal);
    const wheel = new Group();
    wheel.position.set(x, 0.27, z);
    add(wheel, put(new LatheGeometry([[0.05, -0.085], [0.22, -0.085], [0.265, -0.05], [0.27, 0], [0.265, 0.05], [0.22, 0.085], [0.05, 0.085]].map(([r, y]) => new Vector2(r, y)), 28), 0, 0, 0, Math.PI / 2), rubber);
    add(wheel, weld([rod(0.1, 0.2, 0, 0, 0, Math.PI / 2), box(0.22, 0.04, 0.19), box(0.04, 0.22, 0.19)]), metal);
    // They roll sideways, so the wheel faces us
    trunk.add(wheel);
    wheels.push(wheel);
  }

  await breath();
  /* ——— Cut foam: charcoal on top, gold underneath, so an empty spot says what belongs there ——— */
  const at = (i) => [((i % 3) - 1) * CELL, FEET + LIP + H / 2 + (0.5 - Math.floor(i / 3)) * CELL];
  const fw = W - 0.22;
  const fh = H - 0.12;
  const slab = new Shape();
  slab.moveTo(-fw / 2, FEET + LIP + 0.01);
  slab.lineTo(fw / 2, FEET + LIP + 0.01);
  slab.lineTo(fw / 2, FEET + LIP + fh);
  slab.lineTo(-fw / 2, FEET + LIP + fh);
  const round = (cx, cy, w, h, r) => { const p = new Path(); const x = cx - w / 2; const y = cy - h / 2; p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.absarc(x + w - r, y + r, r, -Math.PI / 2, 0); p.lineTo(x + w, y + h - r); p.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2); p.lineTo(x + r, y + h); p.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI); p.lineTo(x, y + r); p.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5); return p; };
  ORDER.forEach((k, i) => { const [x, y] = at(i); slab.holes.push(k === 'mic' ? round(x, y, 0.86, 1.72, 0.42) : k === 'clapper' ? round(x, y, 1.6, 1.36, 0.12) : round(x, y, 1.62, 1.62, 0.8)); });
  const cut = add(trunk, new ExtrudeGeometry(slab, { depth: 0.62, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.02, bevelSegments: 2, curveSegments: phone ? 20 : 32 }), foam);
  cut.position.z = -0.86;
  const bed = add(trunk, new PlaneGeometry(fw, fh), under);
  bed.position.set(0, FEET + LIP + fh / 2, -0.84);

  await breath();
  /* ——— The front. It hangs from the top edge and swings up like the back of a van. ——— */
  const door = new Group();
  door.position.set(0, TOP + 0.02, 0.08);
  trunk.add(door);
  const lid = add(door, new RoundedBoxGeometry(W, H + 0.02, 0.42, 3, 0.04), skin);
  lid.position.set(0, -H / 2, 0.21);
  const art = add(door, new PlaneGeometry(W - 0.12, H - 0.1), face);
  art.position.set(0, -H / 2, 0.426);
  const lt = [];
  for (const y of [0, -H]) { lt.push(box(W + 0.06, edge, edge, 0, y, 0.4)); for (const s of [-1, 1]) lt.push(ball(0.19, (s * W) / 2, y, 0.4)); }
  for (const s of [-1, 1]) lt.push(box(edge, H, edge, (s * W) / 2, -H / 2, 0.4));
  // Hinges along the top
  for (const s of [-0.34, 0, 0.34]) lt.push(rod(0.07, 0.7, s * W, 0.02, 0.02, 0, 0, Math.PI / 2));
  add(door, weld(lt), metal);
  // Egg crate foam inside it
  const crate = new PlaneGeometry(W - 0.3, H - 0.3, phone ? 60 : 96, phone ? 40 : 64);
  { const p = crate.attributes.position; for (let i = 0; i < p.count; i += 1) p.setZ(i, Math.sin(p.getX(i) * 9.4) * Math.sin(p.getY(i) * 9.4) * 0.075); crate.computeVertexNormals(); }
  const nest = add(door, crate, foam);
  nest.rotation.y = Math.PI;
  nest.position.set(0, -H / 2, -0.06);
  nest.castShadow = false;
  // Two latches that turn a quarter and let go
  const latches = [-0.27, 0.27].map((s) => {
    const g = new Group();
    g.position.set(s * W, FEET + LIP + 0.06, 0.52);
    add(trunk, weld([box(0.62, 0.17, 0.05, s * W, FEET + LIP - 0.11, 0.03)]), metal);
    add(door, weld([box(0.66, 0.36, 0.05, s * W, -H + 0.24, 0.45)]), metal);
    const wing = add(g, weld([box(0.44, 0.1, 0.05), rod(0.1, 0.08, 0, 0, 0, Math.PI / 2)]), goldMetal);
    wing.position.z = 0;
    trunk.add(g);
    return { g, wing };
  });
  // The gold light inside
  const strip = new Mesh(new PlaneGeometry(W - 0.5, 0.05), new MeshStandardMaterial({ color: '#000', emissive: '#ffc04a', emissiveIntensity: 0, side: DoubleSide }));
  strip.position.set(0, TOP - 0.13, -0.1);
  trunk.add(strip);
  const glow = new PointLight('#ffa62b', 0, 9, 1.5);
  glow.position.set(0, TOP - 0.35, 0.95);
  const glow2 = new PointLight('#ffb84d', 0, 7, 1.7);
  glow2.position.set(-W * 0.1, FEET + LIP + 0.6, 1.5);
  trunk.add(glow, glow2);

  await breath();
  /* ——— The gear. Each piece is built facing us and about one and a half across. ——— */
  const gear = {};
  const piece = (name, make) => { const root = new Group(); const body = new Group(); root.add(body); const [x, y] = at(ORDER.indexOf(name)); trunk.add(root); gear[name] = { name, root, body, home: new Vector3(x, y, -0.34), k: 0, v: 0, turn: 0, ...make(body) }; };
  const spun = (pts, mat, seg = phone ? 48 : 80) => put(new LatheGeometry(pts.map(([r, y]) => new Vector2(r, y)), seg), 0, 0, 0, Math.PI / 2);

  piece('shutter', (g) => {
    add(g, spun([[0.6, -0.14], [0.74, -0.14], [0.78, -0.1], [0.78, 0.08], [0.74, 0.12], [0.64, 0.13], [0.61, 0.1], [0.6, -0.14]]), dark);
    add(g, spun([[0.655, 0.133], [0.69, 0.136], [0.7, 0.13]]), goldMetal);
    const N = 9;
    const ARC = 6;
    const per = ARC + 3;
    const geo = new BufferGeometry();
    const xyz = new Float32Array(N * per * 3);
    const nor = new Float32Array(N * per * 3);
    const idx = [];
    for (let i = 0; i < N; i += 1) { for (let k = 1; k < per - 1; k += 1) idx.push(i * per, i * per + k, i * per + k + 1); for (let k = 0; k < per; k += 1) { const a = ((i + 1.2) / N) * TAU; const n = new Vector3(Math.cos(a) * 0.42, Math.sin(a) * 0.42, 1).normalize(); nor.set([n.x, n.y, n.z], (i * per + k) * 3); } }
    geo.setAttribute('position', new BufferAttribute(xyz, 3));
    geo.setAttribute('normal', new BufferAttribute(nor, 3));
    geo.setIndex(idx);
    const leaves = new Mesh(geo, new MeshStandardMaterial({ color: '#4a453e', metalness: 0.9, roughness: 0.38, side: DoubleSide }));
    leaves.frustumCulled = false;
    const lines = new BufferGeometry();
    const line = new Float32Array(N * 6);
    lines.setAttribute('position', new BufferAttribute(line, 3));
    const seams = new LineSegments(lines, new LineBasicMaterial({ color: '#ffa200' }));
    seams.frustumCulled = false;
    g.add(leaves, seams);
    let was = -1;
    return {
      open(t) {
        if (Math.abs(t - was) < 0.001) return;
        was = t;
        const R = 0.62;
        const r = R * (0.012 + 0.86 * t);
        const spin = (1 - t) * 1.7;
        const P = Array.from({ length: N + 1 }, (_, i) => { const a = spin + (i / N) * TAU; return [Math.cos(a) * r, Math.sin(a) * r]; });
        const far = ([x, y], [nx, ny]) => { const l = Math.hypot(nx - x, ny - y) || 1; const ux = (nx - x) / l; const uy = (ny - y) / l; const b = nx * ux + ny * uy; const k = -b + Math.sqrt(Math.max(0, b * b - (nx * nx + ny * ny) + R * R)); return [nx + ux * k, ny + uy * k]; };
        const E2 = P.slice(0, N).map((p, i) => far(/** @type {[number, number]} */ (p), /** @type {[number, number]} */ (P[i + 1])));
        for (let i = 0; i < N; i += 1) {
          const from = E2[i];
          const to = E2[(i + N - 1) % N];
          const a0 = Math.atan2(from[1], from[0]);
          let a1 = Math.atan2(to[1], to[0]);
          while (a1 > a0) a1 -= TAU;
          const pts = [P[i], P[i + 1]];
          for (let k = 0; k <= ARC; k += 1) { const a = a0 + ((a1 - a0) * k) / ARC; pts.push([Math.cos(a) * R, Math.sin(a) * R]); }
          pts.forEach(([x, y], k) => xyz.set([x, y, (k === 0 ? 0.05 : 0.01) + i * 0.002], (i * per + k) * 3));
          line.set([P[i][0], P[i][1], 0.062, from[0], from[1], 0.045], i * 6);
        }
        geo.attributes.position.needsUpdate = true;
        lines.attributes.position.needsUpdate = true;
      },
      rest() { this.open(0.72); },
      act(t) { this.open(0.72 * (1 - smooth(0.55, 0.85, t)) + 0.98 * smooth(2.25, 2.6, t)); },
    };
  });

  await breath();
  piece('mic', (g) => {
    const arm = new Group();
    g.add(arm);
    add(arm, weld([rod(0.05, 0.62, 0, -0.54, 0), rod(0.09, 0.14, 0, -0.36, 0), rod(0.07, 0.1, 0, -0.82, 0)]), dark);
    const fuzz = new Mesh(new CapsuleGeometry(0.22, 0.56, 6, 20), new MeshStandardMaterial({ color: '#b9ab90', roughness: 1 }));
    fuzz.position.y = 0.26;
    arm.add(shadowed(fuzz));
    const n = phone ? 620 : 1300;
    const hair = new InstancedMesh(new ConeGeometry(0.021, 0.27, 3), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.9 }), n);
    const m = new Matrix4();
    const q = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const c = new Color();
    for (let i = 0; i < n; i += 1) {
      const a = i * 2.39996;
      const t = (i + 0.5) / n;
      const y = mix(-0.5, 0.5, t);
      const body = clamp(y, -0.28, 0.28);
      const over = (y - body) / 0.22;
      const r = 0.22 * Math.sqrt(Math.max(0, 1 - over * over));
      const dir = new Vector3(Math.cos(a) * r, (y - body), Math.sin(a) * r).normalize();
      dir.add(new Vector3((next() - 0.5) * 0.6, -0.32 + (next() - 0.5) * 0.5, (next() - 0.5) * 0.6)).normalize();
      const p = new Vector3(Math.cos(a) * r, y + 0.26, Math.sin(a) * r).addScaledVector(dir, 0.1);
      const s = 0.75 + next() * 0.55;
      m.compose(p, q.setFromUnitVectors(up, dir), new Vector3(1, s, 1));
      hair.setMatrixAt(i, m);
      hair.setColorAt(i, c.set('#efe6d2').lerp(new Color('#a08f70'), next() * 0.6));
    }
    hair.castShadow = true;
    hair.receiveShadow = true;
    arm.add(hair);
    return { rest() { arm.rotation.z = 0; arm.position.set(0, 0, 0); }, act(t) { const s = settle((t - 0.5) * 0.9); arm.rotation.z = -1.05 * s + Math.sin(t * 3.1) * 0.05 * smooth(1.2, 2, t); arm.position.set(-0.16 * s, 0.12 * s, 0); } };
  });

  await breath();
  piece('play', (g) => {
    add(g, spun([[0.02, -0.16], [0.74, -0.16], [0.78, -0.1], [0.78, 0.0], [0.72, 0.07], [0.6, 0.08], [0.58, 0.02], [0.02, 0.0]]), metal);
    const cap = new Group();
    g.add(cap);
    add(cap, spun([[0.0, 0.3], [0.34, 0.285], [0.49, 0.24], [0.54, 0.16], [0.54, -0.06]]), new MeshPhysicalMaterial({ color: '#0f0e0c', roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 }));
    const tri = new Shape();
    // Rounded corners, the same as his nose
    const pts = [[-0.17, 0.25], [0.27, 0], [-0.17, -0.25]];
    pts.forEach((p, i) => { const a = pts[(i + 2) % 3]; const b = pts[(i + 1) % 3]; const to = (v, k) => /** @type {[number, number]} */ ([p[0] + (v[0] - p[0]) * k, p[1] + (v[1] - p[1]) * k]); const s = to(a, 0.2); const e = to(b, 0.2); if (i === 0) tri.moveTo(...s); else tri.lineTo(...s); tri.quadraticCurveTo(p[0], p[1], ...e); });
    const lit = new MeshStandardMaterial({ color: '#ffa200', emissive: '#ff8a00', emissiveIntensity: 0.25, roughness: 0.4 });
    const arrow = add(cap, new ExtrudeGeometry(tri, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 2 }), lit);
    arrow.position.z = 0.265;
    return { rest() { cap.position.z = 0; lit.emissiveIntensity = 0.25; }, act(t) { const down = smooth(0.62, 0.74, t) * (1 - smooth(0.95, 1.12, t)); cap.position.z = -0.15 * down; lit.emissiveIntensity = 0.25 + 1.5 * smooth(0.7, 0.76, t) * (1 - 0.6 * smooth(1.2, 3, t)); } };
  });

  await breath();
  piece('focus', (g) => {
    const turn = new Group();
    g.add(turn);
    add(turn, spun([[0.5, 0.17], [0.52, 0.2], [0.7, 0.2], [0.735, 0.16], [0.735, -0.16], [0.5, -0.16], [0.48, 0.0]]), dark);
    const teeth = [];
    for (let i = 0; i < 48; i += 1) { const a = (i / 48) * TAU; teeth.push(box(0.05, 0.055, 0.2, Math.cos(a) * 0.745, Math.sin(a) * 0.745, -0.02, 0, 0, a)); }
    add(turn, weld(teeth), rubber);
    const marks = paint(512, 512, (c2) => {
      c2.fillStyle = '#211e1a';
      c2.fillRect(0, 0, 512, 512);
      c2.translate(256, 256);
      const say = ['2', '3', '4', '5', '7', '10', '20', '∞'];
      for (let i = 0; i < 64; i += 1) { c2.save(); c2.rotate((i / 64) * TAU); c2.fillStyle = i % 8 ? 'rgba(247,241,228,.7)' : '#ffa200'; c2.fillRect(-1.5, -250, i % 8 ? 2 : 4, i % 8 ? 12 : 20); c2.restore(); }
      say.forEach((s, i) => { c2.save(); c2.rotate((i / 8) * TAU); c2.fillStyle = '#f7f1e4'; c2.font = `800 40px ${FONT}`; c2.textAlign = 'center'; c2.fillText(s, 0, -196); c2.restore(); });
    });
    const dial = add(turn, new RingGeometry(0.52, 0.71, phone ? 48 : 80), new MeshStandardMaterial({ map: marks, roughness: 0.5, metalness: 0.2 }));
    dial.position.z = 0.203;
    // Three gold dots on each side of the mark, like his freckles
    const dots = [];
    for (const s of [-1, 1]) for (const [x, y] of [[0.17, 0.05], [0.27, -0.01], [0.19, -0.07]]) dots.push(ball(0.026, s * x, -0.62 + y, 0.21));
    add(g, weld(dots), goldMetal);
    const eye = add(g, new SphereGeometry(0.9, 40, 24, 0, TAU, 0, 0.6), new MeshPhysicalMaterial({ color: '#120b1c', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, iridescence: 1, iridescenceIOR: 1.9, iridescenceThicknessRange: [260, 420] }));
    eye.rotation.x = Math.PI / 2;
    eye.position.z = -0.72;
    return { rest() { turn.rotation.z = 0; }, act(t) { turn.rotation.z = -2.1 * (smooth(0.4, 1.05, t) * 1.12 - smooth(1.05, 1.5, t) * 0.12); } };
  });

  await breath();
  piece('tape', (g) => {
    const cloth = new MeshStandardMaterial({ color: '#24221f', roughness: 0.95, bumpScale: 1.4, bumpMap: paint(64, 64, (c2) => { for (let y = 0; y < 64; y += 4) for (let x = 0; x < 64; x += 4) { c2.fillStyle = ((x + y) / 4) % 2 ? '#d0d0d0' : '#505050'; c2.fillRect(x, y, 4, 4); } }, { color: false, repeat: [10, 4] }) });
    const roll = new Group();
    g.add(roll);
    add(roll, spun([[0.5, -0.23], [0.72, -0.23], [0.735, -0.21], [0.735, 0.21], [0.72, 0.23], [0.5, 0.23]]), cloth);
    // You can see the layers on the side of the roll
    const rings = add(roll, new RingGeometry(0.5, 0.725, 64), new MeshStandardMaterial({ roughness: 1, map: paint(256, 256, (c2) => { c2.fillStyle = '#26231f'; c2.fillRect(0, 0, 256, 256); for (let r = 84; r < 128; r += 1.7) { c2.strokeStyle = `rgba(${next() > 0.5 ? '120,110,95' : '0,0,0'},.35)`; c2.beginPath(); c2.arc(128, 128, r, 0, TAU); c2.stroke(); } }) }));
    rings.position.z = 0.232;
    add(roll, spun([[0.5, 0.235], [0.46, 0.235], [0.45, 0.22], [0.45, -0.22], [0.5, -0.235]]), new MeshStandardMaterial({ color: '#c39a5e', roughness: 0.95 }));
    const pull = new Group();
    pull.position.set(0.735, 0, 0);
    const ribbon = new PlaneGeometry(0.42, 1, 8, 12);
    { const p = ribbon.attributes.position; for (let i = 0; i < p.count; i += 1) { const y = p.getY(i) - 0.5; p.setY(i, y < -0.99 ? y + ((i * 5) % 4) * 0.012 : y); p.setZ(i, 0.09 * Math.sin(-y * 2.6)); } ribbon.computeVertexNormals(); }
    const band = add(pull, ribbon, new MeshStandardMaterial({ color: '#2b2825', roughness: 0.95, side: DoubleSide, bumpMap: cloth.bumpMap, bumpScale: 1.2 }));
    band.rotation.y = Math.PI / 2;
    g.add(pull);
    const len = (l) => { pull.visible = l > 0.02; band.scale.y = Math.max(0.02, l); };
    return { yaw: -1.22, sway: 0.14, rest() { len(0); roll.rotation.z = 0; }, act(t) { const l = 1.35 * smooth(0.5, 1.5, t) + 0.28 * smooth(1.8, 2.2, t); len(l); roll.rotation.z = -l / 0.735; } };
  });

  await breath();
  piece('clapper', (g) => {
    const board = paint(640, 420, (c2, w, h) => {
      c2.fillStyle = '#15130f';
      c2.fillRect(0, 0, w, h);
      logo(c2, 34, 30, 62, '#ffa200');
      c2.fillStyle = '#fff';
      c2.font = `800 78px ${FONT}`;
      c2.letterSpacing = '-3px';
      c2.fillText('One day', 122, 94);
      c2.fillStyle = '#ffa200';
      c2.fillText('on set.', 122, 172);
      c2.fillStyle = 'rgba(255,255,255,.3)';
      c2.fillRect(34, 232, w - 68, 3);
      c2.letterSpacing = '0px';
      [['Scene', '2'], ['Take', '1'], ['Crew', 'Flare']].forEach(([a, b], i) => { const x = 38 + i * 172; c2.fillStyle = 'rgba(255,255,255,.72)'; c2.font = '600 30px Inter, sans-serif'; c2.fillText(a, x, 286); c2.fillStyle = '#fff'; c2.font = `800 66px ${FONT}`; c2.fillText(b, x, 360); });
    });
    const slab2 = add(g, new RoundedBoxGeometry(1.5, 0.98, 0.09, 3, 0.03), dark);
    slab2.position.y = -0.18;
    const art2 = add(g, new PlaneGeometry(1.44, 0.93), new MeshStandardMaterial({ map: board, roughness: 0.55 }));
    art2.position.set(0, -0.18, 0.047);
    const lines = (flip) => paint(512, 64, (c2, w, h) => { c2.fillStyle = '#15130f'; c2.fillRect(0, 0, w, h); c2.fillStyle = '#ffa200'; for (let i = -1; i < 8; i += 1) { const x = i * 74; const s = flip ? -46 : 46; c2.beginPath(); c2.moveTo(x, 0); c2.lineTo(x + 38, 0); c2.lineTo(x + 38 + s, h); c2.lineTo(x + s, h); c2.fill(); } });
    const stick = (flip) => { const s = new Group(); add(s, new RoundedBoxGeometry(1.5, 0.17, 0.1, 2, 0.02), dark); const f = add(s, new PlaneGeometry(1.48, 0.155), new MeshStandardMaterial({ map: lines(flip), roughness: 0.5 })); f.position.z = 0.052; return s; };
    const low = stick(false);
    low.position.y = 0.4;
    const hinge = new Group();
    hinge.position.set(-0.7, 0.49, 0);
    const high = stick(true);
    high.position.set(0.7, 0.095, 0);
    hinge.add(high);
    add(g, weld([ball(0.045, -0.7, 0.41, 0.06), ball(0.045, -0.7, 0.55, 0.06)]), metal);
    g.add(low, hinge);
    return { rest() { hinge.rotation.z = 0; }, act(t) { hinge.rotation.z = 0.62 * smooth(0.35, 0.75, t) * (1 - smooth(1.18, 1.25, t)) + (t > 1.25 ? Math.abs(Math.sin((t - 1.25) * 26)) * 0.05 * Math.exp(-(t - 1.25) * 14) : 0); } };
  });

  scene.add(trunk);
  const ground = new Mesh(new PlaneGeometry(60, 30), new ShadowMaterial({ color: '#3a2a10', opacity: 0.36 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  await breath();
  // The gold light spills out onto the floor in front
  const spill = new Mesh(new PlaneGeometry(W * 1.7, 7), new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { on: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main(){ vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vQ; uniform float on; void main(){ float d = length(vQ * vec2(1., 1.) - vec2(0., .5)); gl_FragColor = vec4(1., .70, .12, .62 * on * pow(max(0., 1. - d), 1.6)); }' }));
  spill.rotation.x = -Math.PI / 2;
  spill.position.y = 0.006;
  trunk.add(spill);
  // Where the trunk meets the floor
  const base = new Mesh(new PlaneGeometry(W + 2.4, D + 2.6), new ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vF; void main(){ vF = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vF; void main(){ vec2 q = max(abs(vF) - vec2(${(W / 2 - 0.5).toFixed(2)}, ${(D / 2 - 0.4).toFixed(2)}), 0.); float d = length(q); gl_FragColor = vec4(.13, .085, .03, .56 * exp(-d * d * 1.5)); }` }));
  base.rotation.x = -Math.PI / 2;
  base.position.set(0, 0.004, -D / 2);
  trunk.add(base);
  const his = contact({ power: 0.8, tint: '.13, .085, .03', long: 1.5 });
  const spot = tape('#ffa200', 0.85);
  scene.add(ground, spot, his);

  /* ——— Direction ——— */
  const say = () => host.cueStage;
  const parts = {
    shutter: [[0.45, () => say()?.pose('sleep')], [2.3, () => { say()?.pose('stand'); say()?.hop(0.6); }]],
    mic: [[0.5, () => say()?.pose('listen', 3400)]],
    play: [[0.68, () => { say()?.pose('cheer', 2600); say()?.hop(1); }]],
    focus: [[0.2, () => say()?.pose('stand')], [0.95, () => say()?.snap()]],
    tape: [[0.4, () => say()?.pose('work', 3200)]],
    clapper: [[0.05, () => { const s = say(); if (s) { s.setSlate('Made of\\nmovie gear|2|1'); s.pose('slate', 3800); } }], [0.93, () => say()?.clap()]],
  };
  let picked = null;
  let since = 0;
  let cued = 0;
  let asked = null;

  /* Racking focus. The case holds still while the ring turns, so one frame of it goes soft and comes back sharp, and only
     the ring is drawn live over it. */
  const soft = document.createElement('canvas');
  soft.className = 'cx-scene fl-soft';
  soft.setAttribute('aria-hidden', 'true');
  let racking = false;
  function rack(on) {
    if (on === racking) return;
    racking = on;
    const f = gear.focus.root;
    if (on) {
      f.visible = false;
      el.cxScene.draw();
      f.visible = true;
      soft.width = canvas.width;
      soft.height = canvas.height;
      soft.getContext('2d').drawImage(canvas, 0, 0);
    }
    soft.hidden = !on;
    trunk.children.forEach((/** @type {any} */ c) => { if (c !== f && !c.isLight) c.visible = !on; });
    ground.visible = his.visible = spot.visible = !on;
  }

  function choose(name) {
    if (!gear[name]) return;
    list.forEach((b) => { const on = b.dataset.gear === name; b.setAttribute('aria-pressed', String(on)); b.closest('li').classList.toggle('is-on', on); });
    if (opened < 1.9) { asked = name; wake(); return; }
    rack(false);
    picked = name;
    since = 0;
    cued = 0;
    wake();
  }
  const press = (e) => { const b = e.target.closest('[data-gear]'); if (b) choose(b.dataset.gear); };
  el.addEventListener('click', press);
  const near = (e) => {
    const c = canvas.getBoundingClientRect();
    let best = null;
    let dist = (CELL * trunk.scale.x * mark.unit) / 2;
    for (const g of Object.values(gear)) {
      const [x, y] = mark.spot(g.root.getWorldPosition(new Vector3()));
      const r = Math.hypot(e.clientX - c.left - x, e.clientY - c.top - y) / (g.k > 0.5 ? 1.5 : 1);
      if (r < dist) { dist = r; best = g.name; }
    }
    return opened > 1.9 ? best : null;
  };
  const tap = (e) => { const g = near(e); if (g) choose(g); };
  const over = (e) => { canvas.style.cursor = e.pointerType === 'mouse' && near(e) ? 'pointer' : ''; };
  canvas.addEventListener('click', tap);
  canvas.addEventListener('pointermove', over, { passive: true });

  stageBox.prepend(canvas);
  canvas.before(soft);
  soft.hidden = true;

  let rolled = 0;
  let opened = 0;
  let going = false;
  let fit = 1;
  let cx = 7;
  let away = 12;
  let rock = 0;
  let rockV = 0;
  let last = 0;
  const out = new Vector3();
  const from = new Vector3();

  return {
    scene, camera, cap: phone ? 1.75 : 1.6, exposure: 1.02, watch: canvas, textures: [front, plain],
    size() {
      mark.size();
      const { right } = mark.view;
      const room = right - 0.35 - 2.75;
      fit = Math.min(0.87, room / W);
      cx = 2.75 + (W * fit) / 2 + clamp((room - W * fit) / 2, 0, 1);
      away = right - cx + W * 0.62;
      trunk.scale.setScalar(fit);
      key.position.set(cx - 9.6, 20.4, 19.2);
      key.target.position.set(cx, 2, 0);
      last = 0;
    },
    tick(dt, now) {
      const box2 = canvas.getBoundingClientRect();
      if (!going && box2.top + box2.height * 0.55 < innerHeight * 0.94) going = true;
      if (going) { if (rolled < 1.4) rolled += dt; else opened += dt; }
      /* Rolls in, and rocks back on its wheels when it stops */
      const p = clamp(rolled / 1.35);
      const x = away * Math.pow(1 - p, 2.6);
      const v = dt > 0 ? (x - last) / dt : 0;
      if (rolled > 0.05 && rolled < 1.35) rockV += clamp(-v * 0.02, 0, 0.3) * dt * 2;
      last = x;
      rockV += (-rock * 160 - rockV * 9) * dt;
      rock += rockV * dt;
      trunk.position.set(cx + x, 0, -0.6);
      trunk.rotation.z = rock * 0.6;
      wheels.forEach((w) => { w.rotation.z = -x / fit / 0.27; });
      /* Latches, then the lid */
      latches.forEach(({ g, wing }, i) => { const t = opened - 0.18 - i * 0.2; wing.rotation.z = (Math.PI / 2) * clamp(settle(t * 2.4), 0, 1.15); if (t > 0 && t - dt <= 0) rockV += 0.5; g.visible = opened < 0.72 + i * 0.05; });
      const lift = settle((opened - 0.75) * 0.72);
      door.rotation.x = -1.74 * lift;
      const lit = smooth(0.78, 1.7, opened);
      glow.intensity = 26 * lit;
      glow2.intensity = 9 * lit;
      strip.material.emissiveIntensity = 5 * lit;
      spill.material.uniforms.on.value = lit;
      under.emissiveIntensity = 0.12 + 0.5 * lit;
      /* The first piece shows itself, so it is clear that they all will */
      if (opened > 1.9 && !picked) choose(asked || 'shutter');
      /* What is out, and what goes back */
      since += dt;
      const act = since - 0.55;
      for (const g of Object.values(gear)) {
        const goal = g.name === picked ? 1 : 0;
        g.v += ((goal - g.k) * 62 - g.v * 13.5) * dt;
        g.k += g.v * dt;
        const k = clamp(g.k, 0, 1.1);
        g.root.visible = !racking || g.name === 'focus';
        const forth = smooth(0, 0.55, k);
        const across = smooth(0.25, 1, k);
        from.copy(g.home);
        out.set((phone ? 0 : -0.15), FEET + LIP + H * 0.5, 2.5);
        g.root.position.set(mix(from.x, out.x, across), mix(from.y, out.y, across) + Math.sin(now * 1.3) * 0.05 * k, mix(from.z, out.z, forth));
        g.root.scale.setScalar(mix(1, phone ? 2.05 : 1.62, across));
        // Once around in the light, then it sways
        const spin = goal ? TAU * (1 - Math.pow(1 - clamp(since / 0.95), 3)) : 0;
        g.turn = goal ? spin : g.turn * Math.exp(-dt * 9);
        if (goal && since > 1) g.turn = TAU;
        if (!goal && g.turn > Math.PI) g.turn -= TAU;
        g.root.rotation.set(-0.1 * k + Math.sin(now * 0.9) * 0.05 * k, g.turn + ((g.yaw || -0.3) + Math.sin(now * 0.8) * (g.sway || 0.3)) * k, 0);
        if (goal && act > 0) g.act(act); else if (k < 0.5) g.rest();
      }
      if (picked) {
        const lines = parts[picked];
        while (cued < lines.length && act > lines[cued][0]) { lines[cued][1](); cued += 1; }
        if (picked === 'focus' && gear.focus.k > 0.9 && act > 0.05 && act < 2) {
          rack(true);
          const t = act;
          const b = t < 0.4 ? smooth(0.05, 0.4, t) : 1 - (smooth(0.5, 1.05, t) * 1.0);
          soft.style.filter = `blur(${(b * box2.width * 0.0085).toFixed(2)}px)`;
          soft.style.transform = `scale(${(1 + b * 0.018).toFixed(4)})`;
          if (t > 1.12) rack(false);
        } else rack(false);
      }
      his.material.uniforms.up.value = mark.hold();
      return true;
    },
    off() {
      rack(false);
      el.removeEventListener('click', press);
      canvas.removeEventListener('click', tap);
      canvas.removeEventListener('pointermove', over);
      soft.remove();
      mark.off();
    },
    gear, choose, clock: (r, o) => { rolled = r; opened = o; going = true; },
  };
}
