/** Puts the parts together and moves them. One rig serves every stage on the page. */
import { Group, MathUtils, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, CanvasTexture, Quaternion, Vector3 } from 'three';
import { cameraBody, eye, hand, hose, materials, reel, shoe, slate, slateTexture } from './parts.js';

const HIP = 1.46;
/** Shoes are modeled small and worn big. */
const SHOE = 1.26;
const Y = new Vector3(0, 1, 0);
const a = new Vector3();
const b = new Vector3();
const c = new Vector3();
const p1 = new Vector3();
const p2 = new Vector3();
const X = new Vector3();
const F = new Vector3();
const Q = new Vector3();
const m4 = new Matrix4();
const q4 = new Quaternion();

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
  constructor() {
    const mats = materials();
    this.mats = mats;
    this.root = new Group();
    this.torso = new Group();
    this.root.add(this.torso);
    const cam = cameraBody(mats);
    this.btn = cam.btn;
    this.body = new Group();
    this.body.position.y = 1.18;
    this.body.add(cam.group);
    this.torso.add(this.body);
    // Reels
    this.reelA = reel(mats, 0.84, 0.72);
    this.reelA.position.set(-0.36, 1.78, -0.12);
    this.reelB = reel(mats, 0.62, 0.62);
    this.reelB.position.set(0.83, 1.55, -0.34);
    this.body.add(this.reelA, this.reelB);
    // Eye
    this.eye = eye(mats);
    this.eye.group.position.set(0.1, 0.0, 0.91);
    this.eye.group.scale.setScalar(1.05);
    this.body.add(this.eye.group);
    // Arms
    this.armL = hose(mats, 6, 0.205, 0.36);
    this.armR = hose(mats, 6, 0.205, 0.36);
    this.handL = hand(mats, true);
    this.handR = hand(mats, false);
    this.torso.add(this.armL, this.armR, this.handL.group, this.handR.group);
    // Legs
    this.legL = hose(mats, 3, 0.25, 0.34);
    this.legR = hose(mats, 3, 0.25, 0.34);
    this.shoeL = shoe(mats);
    this.shoeR = shoe(mats);
    this.shoeL.scale.setScalar(SHOE);
    this.shoeR.scale.setScalar(SHOE);
    this.root.add(this.legL, this.legR, this.shoeL, this.shoeR);
    // Slate
    this.slate = slate(mats);
    this.torso.add(this.slate.group);
    // Soft shadow on the floor
    this.blob = new Mesh(new PlaneGeometry(4.5, 2.5), new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false, toneMapped: false }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.position.y = 0.005;
    this.floor = new Group();
    this.floor.add(this.blob);
    this.scene = new Group();
    this.scene.add(this.root, this.floor);
  }

  limb(chain, from, to, bend, squeeze) {
    const n = chain.children.length;
    b.copy(from).add(to).multiplyScalar(0.5).add(bend);
    const at = (t, out) => { const k = 1 - t; return out.set(k * k * from.x + 2 * k * t * b.x + t * t * to.x, k * k * from.y + 2 * k * t * b.y + t * t * to.y, k * k * from.z + 2 * k * t * b.z + t * t * to.z); };
    let len = 0;
    at(0, p1);
    for (let i = 1; i <= 12; i += 1) { at(i / 12, p2); len += p1.distanceTo(p2); p1.copy(p2); }
    const seg = len / n;
    chain.children.forEach((s, i) => {
      at(i / n, p1);
      at((i + 1) / n, p2);
      s.position.copy(p1).add(p2).multiplyScalar(0.5);
      s.quaternion.setFromUnitVectors(Y, c.copy(p2).sub(p1).normalize());
      const k = seg / squeeze;
      const w = 1 / Math.sqrt(MathUtils.clamp(k, 0.75, 1.4));
      s.scale.set(MathUtils.clamp(w, 0.9, 1.1), k * 1.22, MathUtils.clamp(w, 0.9, 1.1));
    });
    // Which way the limb is heading when it arrives
    return c.copy(to).sub(at(0.86, p1)).normalize();
  }

  arm(chain, h, from, s, mirror) {
    const to = a.set(...s.p);
    this.limb(chain, from, to, X.set(...s.e).multiplyScalar(0.62), 0.36);
    F.set(...s.f).normalize();
    Q.set(...s.q);
    Q.addScaledVector(F, -Q.dot(F)).normalize();
    X.crossVectors(F, Q);
    m4.makeBasis(X, F, Q);
    h.group.quaternion.setFromRotationMatrix(m4);
    h.group.position.copy(to);
    h.fingers.forEach((f, i) => {
      const k = i === 0 ? s.i : s.c;
      f.base.rotation.set(k * 1.6, 0, f.z * (1 - k * 0.75));
      f.tip.rotation.x = k * 1.8;
    });
    h.thumb.rotation.set(MathUtils.lerp(1.05, 0, s.t), 0, MathUtils.lerp(-0.1, -1.5, s.t));
    h.thumbTip.rotation.x = MathUtils.lerp(0.7, -0.12, s.t);
    if (mirror) h.group.updateMatrix();
  }

  /** s: a full pose, already sprung. extra: reel angle and the words on the board. */
  apply(s, extra) {
    // air lifts all of Cue, feet too. y alone bobs the body over planted feet until it is high enough to leave the floor.
    const air = extra.air || 0;
    const lift = Math.max(0, s.y - 0.14);
    this.root.position.set(s.x, s.y + air, 0);
    this.root.rotation.y = s.ry;
    const sq = 1 + s.sq;
    this.torso.position.y = HIP - (1 - sq) * 0.5;
    this.torso.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
    this.torso.rotation.set(s.lx, s.by, s.lz);
    this.reelA.rotation.z = -extra.reel;
    this.reelB.rotation.z = -extra.reel * 1.39;

    const e = this.eye;
    e.ball.position.set(s.gx * 0.105, s.gy * 0.09, 0);
    e.ball.rotation.set(-s.gy * 0.12, s.gx * 0.12, 0);
    e.aperture.set(MathUtils.clamp(s.pupil, 0.02, 1));
    const lid = MathUtils.clamp(s.lid, 0, 1);
    e.upper.rotation.x = MathUtils.lerp(-1.12, 1.35, lid);
    e.lower.rotation.x = Math.PI + MathUtils.lerp(1.3, 0.2, MathUtils.clamp(Math.max(s.low, lid > 0.8 ? (lid - 0.8) * 2 : 0), 0, 1));
    e.lidGroup.rotation.z = s.tilt;
    e.glint.visible = e.glint2.visible = lid < 0.72;

    this.arm(this.armL, this.handL, p2.set(-1.12, 0.5, 0.36).clone(), s.L, true);
    this.arm(this.armR, this.handR, p2.set(1.14, 0.56, 0.14).clone(), s.R, false);

    const leg = (chain, foot, side, pitch, turn, sh) => {
      sh.position.set(foot[0], foot[1] + lift - s.y, foot[2]);
      sh.rotation.set(pitch, turn, 0, 'YXZ');
      const ankle = a.set(0, 0.66 * SHOE, -0.13 * SHOE).applyEuler(sh.rotation).add(sh.position);
      this.limb(chain, X.set(side * 0.47, HIP + 0.08, 0.02).clone(), ankle.clone(), Q.set(0, 0, 0.12 + Math.max(0, ankle.z) * 0.2 + Math.max(0, 0.62 - (HIP - ankle.y)) * 0.6), 0.34);
    };
    leg(this.legL, s.fl, -1, s.pl, s.tl, this.shoeL);
    leg(this.legR, s.fr, 1, s.pr, s.tr, this.shoeR);

    const show = s.sl > 0.02;
    this.slate.group.visible = show;
    if (show) {
      const h = s.R.p;
      this.slate.group.position.set(h[0] + 0.12, h[1] + 0.92, h[2] + 0.12);
      this.slate.group.rotation.set(-0.06, -s.ry * 0.75, -0.07);
      this.slate.group.scale.setScalar(MathUtils.clamp(s.sl, 0.02, 1.1));
      this.slate.arm.rotation.z = MathUtils.clamp(s.so, 0, 1) * 0.72;
      const tex = slateTexture(extra.slate || {});
      if (this.slate.face.material.map !== tex) { this.slate.face.material.map = tex; this.slate.face.material.needsUpdate = true; }
    }
    this.floor.position.set(s.x, 0, 0);
    const k = MathUtils.clamp(1 - (Math.max(0, s.y) + Math.abs(air)) * 0.35, 0, 1);
    this.blob.scale.set(k, k, 1);
    this.blob.material.opacity = (extra.shadow === undefined ? 1 : extra.shadow) * k;
  }
}
