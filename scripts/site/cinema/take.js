/** Runs in the browser for export.mjs: poses Flare and reads out every piece of him. */
import { Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import '../cue/index.js';
import { detail } from '../cue/parts.js';
import { POSES, pose } from '../cue/poses.js';
import { touch } from './touch.js';

// Every stitch, for the film camera
detail.fine = true;

const round = (x) => Math.round(x * 1e5) / 1e5;

/** @type {any} */ (window).takeOut = (name, board, more) => {
  const cue = /** @type {any} */ (window).CFCue;
  const el = document.createElement('div');
  el.style.cssText = 'position:relative;width:400px;height:430px';
  Object.assign(el.dataset, { cue: name, cueFrame: 'full', cueSlate: board || '' });
  document.body.append(el);
  const stage = cue.mount(el);
  const s = pose(name);
  // The moment of the move the picture is taken: seconds on his own clock, then seconds since the pose began
  const { when = [0.9, 1.2], touch: on, ...rest } = more || {};
  if (POSES[name].anim) POSES[name].anim(s, when[0], when[1]);
  // Small changes for one picture, like a hand laid flat on the thing he is sitting on
  for (const [k, w] of Object.entries(rest)) { if (w && typeof w === 'object' && !Array.isArray(w)) Object.assign(s[k], w); else s[k] = w; }
  if (on) touch(s, on);
  stage.lag = { mane: 0, maneV: 0, flare: 0, flareV: 0, tail: [0, 0, 0], tailV: [0, 0, 0], hang: [0, 0], hangV: [0, 0] };
  stage.t = 0.9;
  stage.draw(s);
  const { rig } = cue.make();
  const at = new Map([[rig.armL.mesh, 'sleeve'], [rig.armR.mesh, 'sleeve'], [rig.legL.mesh, 'leg'], [rig.legR.mesh, 'leg'], [rig.tail.mesh, 'tail'], [rig.face.mouth.lip.mesh, 'lip'], [rig.face.mouth.low.mesh, 'lip'],
    [rig.mane.front, 'blade'], [rig.mane.edge, 'edge'], [rig.mane.cut, 'edge'], [rig.mane.back, 'petal'], [rig.slate.face, 'board'], [rig.torso.children[0].children[0], 'coat']]);
  const under = (o) => { for (let p = o; p; p = p.parent) { if (p === rig.mic) return 'mic'; if (p === rig.face.group) return 'face'; if (p === rig.handL.group || p === rig.handR.group) return 'hand'; if (p === rig.shoeL || p === rig.shoeR) return 'shoe'; if (p === rig.barrel.group) return 'barrel'; if (p === rig.slate.group) return 'slate'; if (p === rig.hang) return 'tape'; } return 'body'; };
  const parts = [];
  const v = new Vector3();
  const m = new Matrix4();
  rig.scene.updateMatrixWorld(true);
  rig.scene.traverseVisible((o) => {
    if (!o.isMesh) return;
    const mat = o.userData.of || (o === rig.slate.face ? 'board' : o.material.map ? 'stripes' : 'other');
    // The renderer grows its own eyes and fur, and needs no painted shadow
    if (mat === 'other') return;
    const { position: P, normal: N, uv: U } = o.geometry.attributes;
    const ix = o.geometry.index;
    const idx = ix ? Array.from(ix.array) : Array.from({ length: P.count }, (_, i) => i);
    const uv = U ? Array.from(U.array, round) : null;
    // Where each point is on the piece itself, at its true size. Weave, grain and wear are laid on by this, so they stay put when he moves.
    const size = new Vector3();
    for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k += 1) {
      m.copy(o.matrixWorld);
      if (o.isInstancedMesh) { const i4 = new Matrix4(); o.getMatrixAt(k, i4); m.multiply(i4); }
      m.decompose(new Vector3(), new Quaternion(), size);
      const turn = new Matrix3().getNormalMatrix(m);
      const pos = [];
      const nor = [];
      const own = [];
      for (let i = 0; i < P.count; i += 1) {
        v.fromBufferAttribute(P, i);
        own.push(round(v.x * size.x), round(v.y * size.y), round(v.z * size.z));
        v.applyMatrix4(m); pos.push(round(v.x), round(v.y), round(v.z));
        v.fromBufferAttribute(N, i).applyMatrix3(turn).normalize(); nor.push(round(v.x), round(v.y), round(v.z));
      }
      parts.push({ mat, at: at.get(o) || under(o), kind: o.geometry.type, pos, nor, rest: own, idx, uv, flip: m.determinant() < 0, n: k, frame: m.toArray() });
    }
  });
  const skull = rig.face.group.matrixWorld.toArray();
  const eyes = rig.face.eyes.map((e) => ({ ball: e.group.matrixWorld.toArray(), look: e.look.matrixWorld.toArray(), pupil: e.pupil.scale.x, r: 0.345 }));
  const map = rig.slate.group.visible ? rig.slate.face.material.map.image.toDataURL('image/png') : null;
  const stripes = [];
  rig.slate.group.traverse((o) => { if (o.isMesh && o.material.map && o !== rig.slate.face) stripes.push(o.material.map.image.toDataURL('image/png')); });
  const cam = cue.make().camera;
  const colors = { jacket: '#e9dfce', trim: '#1c1a1b' };
  const [open, smile, wide, skew] = rig.face.mouth.key.split(' ').map(Number);
  const data = { name, parts, skull, mouth: { open, smile, wide, skew }, eyes, board: map, stripes: map ? stripes : [], colors, camera: { at: cam.position.toArray(), look: cam.matrixWorld.toArray(), fov: cam.fov } };
  cue.unmount(el);
  el.remove();
  return data;
};
