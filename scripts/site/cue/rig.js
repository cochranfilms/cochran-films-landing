/** Puts Flare together and moves every part. One rig serves every stage on the page. */
import { CanvasTexture, Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { weld } from './weld.js';
import { dress, floorShadow, near } from './real.js';
import { Bendy, Mane, barrel, boot, face, hand, materials, mic, slate, slateTexture, torso } from './parts.js';

const HIP = 1.02;
/** Big head, small body. */
const BODY = 0.86;
const HEAD = 1.06;
const Y = new Vector3(0, 1, 0);
const a = new Vector3();
const c = new Vector3();
const p1 = new Vector3();
const p2 = new Vector3();
const X = new Vector3();
const F = new Vector3();
const Q = new Vector3();
const m4 = new Matrix4();
const q4 = new Quaternion();
const { clamp, lerp } = MathUtils;

function shadowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const r = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  r.addColorStop(0, 'rgba(0,0,0,.5)');
  r.addColorStop(0.45, 'rgba(0,0,0,.24)');
  r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new CanvasTexture(cv);
}

export class Rig {
  /** real: made of real materials (real.js) instead of clay. */
  constructor(real) {
    const mats = materials(real);
    this.real = !!real;
    this.mats = mats;
    this.root = new Group();
    // Torso, pinned at the hips
    this.torso = new Group();
    this.root.add(this.torso);
    const body = torso(mats);
    this.hang = body.hang;
    body.group.scale.setScalar(BODY);
    this.torso.add(body.group);
    // Head, pinned at the neck
    this.head = new Group();
    this.head.position.set(0, 0.9, 0.02);
    this.torso.add(this.head);
    this.skull = new Group();
    this.skull.position.y = 1.02;
    this.skull.scale.setScalar(HEAD);
    this.head.add(this.skull);
    this.face = face(mats);
    this.mane = new Mane(mats);
    this.barrel = barrel(mats);
    this.skull.add(this.face.group, this.mane.group, this.barrel.group);
    // Arms
    const sleeve = (f) => lerp(0.21, 0.165, f) + Math.sin(f * Math.PI) * 0.02;
    this.armL = new Bendy(mats.jacket, 16, 20, sleeve, this.torso);
    this.armR = new Bendy(mats.jacket, 16, 20, sleeve, this.torso);
    this.handL = hand(mats, true);
    this.handR = hand(mats, false);
    this.torso.add(this.handL.group, this.handR.group);
    // Legs
    const leg = (f) => lerp(0.27, 0.225, f);
    this.legL = new Bendy(mats.pants, 12, 20, leg, this.root);
    this.legR = new Bendy(mats.pants, 12, 20, leg, this.root);
    this.shoeL = boot(mats);
    this.shoeR = boot(mats);
    this.root.add(this.shoeL, this.shoeR);
    // Tail
    this.tail = new Bendy(mats.cable, 24, 14, (f) => lerp(0.1, 0.062, Math.min(1, f * 1.6)), this.torso);
    this.mic = mic(mats);
    this.torso.add(this.mic);
    // Slate
    this.slate = slate(mats);
    this.torso.add(this.slate.group);
    // Soft shadow on the floor
    this.blob = real ? floorShadow() : new Mesh(new PlaneGeometry(4.1, 2.4), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.005;
    this.floor = new Group();
    this.floor.add(this.blob);
    this.scene = new Group();
    this.scene.add(this.root, this.floor);
    // Everything that moves or hides on its own. The rest is welded together.
    const f = this.face;
    // Too small or too low to throw a shadow anyone would see.
    const small = [...f.brows, f.nose, ...f.mouth.fangs, f.shades, this.hang, this.shoeL, this.shoeR, ...f.eyes.map((e) => e.group)];
    small.forEach((g) => g.traverse((m) => { m.castShadow = false; }));
    const skins = [this.armL, this.armR, this.legL, this.legR, this.tail, f.mouth.lip, f.mouth.low].map((b) => b.mesh);
    const paws = [this.handL, this.handR].flatMap((h) => [h.group, h.thumb, h.thumbTip, ...h.fingers.flatMap((x) => [x.base, x.tip])]);
    weld(this.scene, new Set([
      this.root, this.floor, this.blob, this.torso, this.head, f.group, this.barrel.group, f.shades, f.nose, f.mouth.group, ...f.mouth.fangs, ...f.brows,
      ...[f.mouth.inside, f.mouth.tongue, f.mouth.teeth, f.mouth.hole].filter(Boolean).map((x) => x.m), ...f.eyes.flatMap((e) => [e.group, e.look, e.pupil, e.glint, e.glint2, e.lids, e.upper, e.lower]),
      ...skins, ...paws, this.shoeL, this.shoeR, this.mic, this.hang, this.slate.group, this.slate.arm, this.slate.face,
    ]), mats.family);
    if (real) this.finish();
  }

  /** The pieces that are never welded get what they are made of put on them here. */
  finish() {
    const wrap = new Map([[this.armL, [0.6, 1.15]], [this.armR, [0.6, 1.15]], [this.legL, [0.78, 0.55]], [this.legR, [0.78, 0.55]], [this.tail, [0.25, 3]]].map(([b, w]) => [/** @type {any} */ (b).mesh, w]));
    const { mouth } = this.face;
    [mouth.inside, mouth.tongue, mouth.teeth].forEach((x) => { x.m.receiveShadow = false; wrap.set(x.m, [0.7, 0.25]); });
    this.scene.traverse((/** @type {any} */ o) => {
      const s = o.isMesh && o.material.userData.stuff;
      if (!s) return;
      o.userData.of = s.name;
      dress(o.geometry, s, wrap.get(o));
      o.material = o.material.userData.material;
    });
    this.face.group.children.forEach((/** @type {any} */ o) => { if (o.material && o.material.stencilWrite) o.renderOrder = -2; });
  }

  /** Where his big soft shapes are right now, for the shade they throw on each other and on the floor. */
  settle(camera) {
    camera.updateMatrixWorld();
    this.scene.updateMatrixWorld();
    near(0, this.face.group, 0, 0, 0, 0.98, camera);
    near(1, this.torso, 0, 0.46, 0, 0.56, camera);
    near(2, this.handL.group, 0, 0.28, 0, 0.36, camera);
    near(3, this.handR.group, 0, 0.28, 0, 0.36, camera);
    near(4, this.shoeL, 0, 0.3, 0.1, 0.36, camera);
    near(5, this.shoeR, 0, 0.3, 0.1, 0.36, camera);
    near(6, this.slate.group, 0, this.slate.group.visible ? 0.1 : -99, 0, 0.55, camera);
    const f = this.blob.userData.floor;
    [this.shoeL, this.shoeR].forEach((sh, i) => { a.setFromMatrixPosition(sh.matrixWorld); const t = this.root.rotation.y + sh.rotation.y; f.uFeet.value[i].set(a.x, a.z, Math.sin(t), Math.cos(t)); if (i) f.uRise.value.y = Math.max(0, a.y); else f.uRise.value.x = Math.max(0, a.y); });
    [this.handL.group, this.handR.group].forEach((h, i) => { a.set(0, 0.3, 0); h.localToWorld(a); f.uHands.value[i].set(a.x, a.y, a.z, 0.34); });
    a.set(0, 0.35, 0); this.torso.localToWorld(a);
    f.uOver.value.set(a.x, a.y, a.z, 0.8);
  }

  /** One soft curve from joint to joint. Longer reaches thin the limb a little, short ones fatten it. */
  limb(skin, from, to, bend, rest) {
    const mx = (from.x + to.x) / 2 + bend.x;
    const my = (from.y + to.y) / 2 + bend.y;
    const mz = (from.z + to.z) / 2 + bend.z;
    const n = skin.rings;
    let len = 0;
    for (let i = 0; i <= n; i += 1) {
      const t = i / n;
      const k = 1 - t;
      skin.point(i, k * k * from.x + 2 * k * t * mx + t * t * to.x, k * k * from.y + 2 * k * t * my + t * t * to.y, k * k * from.z + 2 * k * t * mz + t * t * to.z);
      if (i) len += skin.pts[i].distanceTo(skin.pts[i - 1]);
    }
    skin.fat = clamp(Math.sqrt(rest / Math.max(0.2, len)), 0.84, 1.08);
    skin.done();
  }

  arm(skin, h, side, s) {
    const to = a.fromArray(s.p);
    F.fromArray(s.f).normalize();
    this.limb(skin, p1.set(side * 0.44, 0.74, 0.03), to, X.fromArray(s.e).multiplyScalar(0.6), 1.15);
    Q.fromArray(s.q);
    Q.addScaledVector(F, -Q.dot(F)).normalize();
    X.crossVectors(F, Q);
    m4.makeBasis(X, F, Q);
    h.group.quaternion.setFromRotationMatrix(m4);
    h.group.position.copy(to);
    h.fingers.forEach((f, i) => {
      const k = i === 0 ? s.i : s.c;
      f.base.rotation.set(k * 1.55, 0, f.z * (1 - k * 0.75));
      f.tip.rotation.x = k * 1.75;
    });
    h.thumb.rotation.set(lerp(1.05, 0, s.t), 0, lerp(-0.1, -1.45, s.t));
    h.thumbTip.rotation.x = lerp(0.7, -0.12, s.t);
  }

  /**
   * s: a full pose, already sprung. extra: what trails behind it (mane, tail, tape), the words on the board,
   * how high off the floor, and what this visitor dressed Flare in.
   */
  apply(s, extra) {
    const lag = extra.lag;
    const air = (extra.air || 0) + s.up;
    this.mats.wear(extra.jacket);
    this.face.shades.visible = !!extra.shades;
    // x shifts the weight over feet that stay where they are.
    this.root.position.set(0, air, 0);
    this.root.rotation.y = s.ry;
    const sq = 1 + s.sq;
    const fat = 1 / Math.sqrt(sq);
    this.torso.position.set(s.x, HIP + s.y - (1 - sq) * 0.35, 0);
    this.torso.scale.set(fat, sq, fat);
    this.torso.rotation.set(s.lx, s.by, s.lz);

    // Head and mane
    this.head.rotation.set(s.hx, s.hy, s.hz, 'YXZ');
    const shut = clamp(s.shut, 0, 1);
    const front = lerp(0.06, 0.74, shut);
    this.barrel.group.position.z = front;
    this.mane.set(shut, s.flare + lag.flare, s.spin + lag.mane, front - 0.035, extra.ripple);
    const f = this.face;
    f.group.position.z = -0.34 * shut;
    f.group.visible = shut < 0.995;

    // Eyes
    const lid = clamp(s.lid, 0, 1);
    f.eyes.forEach((e, i) => {
      const wink = i ? 0 : clamp(s.wink, 0, 1);
      const l = Math.max(lid, wink);
      const lo = clamp(Math.max(s.low * 0.8, (l - 0.62) / 0.38), 0, 1);
      // A blink closes low, like a sleepy smile. A wink closes high, like a laugh.
      const line = lerp(0.42, -0.36, wink);
      e.look.rotation.set(-s.gy * 0.4, s.gx * 0.46 - (i ? 1 : -1) * 0.13, 0);
      const k = clamp(0.62 + s.pupil * 0.5, 0.4, 1.16);
      e.pupil.scale.set(k, 1, k);
      e.glint.position.x = 0.1 + s.gx * 0.05;
      e.glint.position.y = 0.13 + s.gy * 0.04;
      e.upper.rotation.x = lerp(-1.2, line, l);
      e.lower.rotation.x = Math.PI + lerp(1.32, line, lo);
      e.lids.rotation.z = (i ? -1 : 1) * s.tilt;
      e.glint.visible = e.glint2.visible = l < 0.6;
      if (e.eye) {
        // As wide as the clay one shows: that is a cap lying in the iris, and only its middle stands clear of it.
        e.eye.uPupil.value = Math.min(0.64, 1.024 * k * (k >= 1 ? 0.565 : Math.min(0.565, Math.sqrt(0.02336 / (1 - k * k)))));
        const over = (h, to) => { const c1 = Math.cos(h.rotation.x); to.set(-Math.sin(e.lids.rotation.z) * c1, Math.cos(e.lids.rotation.z) * c1, Math.sin(h.rotation.x)); };
        over(e.upper, e.eye.uUp.value);
        over(e.lower, e.eye.uLow.value);
      }
    });
    f.brows.forEach((b, i) => {
      const side = i ? 1 : -1;
      b.position.y = 0.7 + s.bh * 0.13 + side * s.bs * 0.1 - lid * 0.05;
      b.position.z = 0.74 - Math.max(0, s.bh) * 0.05;
      b.rotation.set(-0.2, side * 0.26, -side * (s.ba * 0.62 + 0.1));
    });
    f.mouth.set(s.mo, s.ms, s.mw, s.mk);
    f.nose.position.x = s.mk * 0.02;

    this.arm(this.armL, this.handL, -1, s.L);
    this.arm(this.armR, this.handR, 1, s.R);

    // Feet stay on the floor and tip over their own heel and toe
    const leg = (skin, foot, side, pitch, turn, sh) => {
      const down = pitch > 0 ? 0.7 * Math.sin(pitch) : 0.37 * Math.sin(-pitch);
      sh.position.set(foot[0], foot[1] + down, foot[2]);
      sh.rotation.set(pitch, turn, 0, 'YXZ');
      const ankle = c.set(0, 0.6, -0.05).applyEuler(sh.rotation).add(sh.position);
      const hip = p2.set(side * 0.27, -0.02, 0).applyEuler(this.torso.rotation);
      hip.add(this.torso.position);
      const slack = Math.max(0, 0.62 - hip.distanceTo(ankle));
      this.limb(skin, hip, ankle, X.set(side * 0.03, 0, 0.05 + slack * 0.7 + Math.max(0, ankle.z) * 0.12), 0.55);
    };
    leg(this.legL, s.fl, -1, s.pl, s.tl, this.shoeL);
    leg(this.legR, s.fr, 1, s.pr, s.tr, this.shoeR);

    // Tail: rooted at the back, the mic trails after everything else
    const tip = p1.set(s.T[0] + lag.tail[0], s.T[1] + lag.tail[1], s.T[2] + lag.tail[2]);
    const lean = s.T[3];
    // When his mane swings round, or tips, toward the mic, the tail carries it clear. Real things don't pass through each other.
    if (this.real) tip.z += Math.max(0, -tip.x * Math.sin(s.hy)) * 1.4 + Math.max(0, -0.8 * Math.sin(s.hx));
    const T = this.tail;
    const bx = 0;
    const by = 0.1;
    const bz = -0.5;
    const c1 = [tip.x * 0.55, by - 0.42, bz - 0.55];
    const c2 = [tip.x - lean * 0.7, tip.y - 0.85, tip.z - 0.12];
    for (let i = 0; i <= T.rings; i += 1) {
      const t = i / T.rings;
      const k = 1 - t;
      const w0 = k * k * k;
      const w1 = 3 * k * k * t;
      const w2 = 3 * k * t * t;
      const w3 = t * t * t;
      T.point(i, w0 * bx + w1 * c1[0] + w2 * c2[0] + w3 * tip.x, w0 * by + w1 * c1[1] + w2 * c2[1] + w3 * tip.y, w0 * bz + w1 * c1[2] + w2 * c2[2] + w3 * tip.z);
    }
    T.done();
    this.mic.position.copy(tip);
    this.mic.quaternion.setFromUnitVectors(Y, c.copy(tip).sub(T.pts[T.rings - 2]).normalize());
    this.hang.rotation.set(lag.hang[1], -0.6, lag.hang[0]);

    const show = s.sl > 0.02;
    this.slate.group.visible = show;
    if (show) {
      const h = s.R.p;
      this.slate.group.position.set(h[0] + 0.2, h[1] + 0.86, h[2] + 0.16);
      this.slate.group.rotation.set(-0.06, -s.ry * 0.75 - s.by, -0.07);
      this.slate.group.scale.setScalar(clamp(s.sl, 0.02, 1.1) * 0.98);
      this.slate.arm.rotation.z = clamp(s.so, 0, 1) * 0.72;
      const tex = slateTexture(extra.slate || {});
      if (this.slate.face.material.map !== tex) { this.slate.face.material.map = tex; this.slate.face.material.needsUpdate = true; }
    }
    const k = clamp(1 - Math.abs(air) * 0.35, 0, 1);
    const seen = extra.shadow === undefined ? 1 : extra.shadow;
    if (this.real) {
      this.blob.userData.floor.uAll.value = seen * k;
      // The fur on the mic hangs down, and is late to every move
      const fur = /** @type {any} */ (this.mic.children).find((o) => o.isInstancedMesh);
      if (fur) { const v = extra.lag.tailV; fur.material.userData.sway.value.set(-v[0] * 0.16, -0.55 - v[1] * 0.16, 0).applyQuaternion(q4.copy(this.mic.quaternion).invert()); }
      return;
    }
    this.blob.scale.set(k, k, 1);
    this.blob.material.opacity = seen * k;
  }
}
