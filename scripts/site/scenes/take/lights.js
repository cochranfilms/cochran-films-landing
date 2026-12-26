/** Shot 1. You're on lights. Gray boxes: the sofa, the man, the microphone and the lamp, each where the photo has them. */
import { mix, smooth } from '../mark.js';
import { dolly, fader, shoot } from './gear.js';
import { gray } from './gray.js';

const MIC = [-0.6, 0.98, 0.95];

export default async function lights({ hand }) {
  const g = gray();
  const { scene, camera } = g;
  g.floor(14, 14, 0x3a3835);
  g.box(9, 3.2, 0.2, 0x8f8b84, [0, 1.6, -1.7]);
  g.box(9, 0.62, 0.5, 0xb8b4ac, [0, 1.72, -1.5]); // the white shelf
  g.box(0.42, 0.5, 0.12, 0x77736c, [0.55, 2.3, -1.4]); g.box(0.9, 0.52, 0.1, 0x6b6862, [1.55, 2.3, -1.4]);
  g.box(4.6, 0.62, 0.9, 0x5a5854, [0, 0.42, -0.55]); g.box(4.6, 0.66, 0.34, 0x625f5a, [0, 0.98, -0.95]); // the sofa
  g.box(0.98, 0.82, 0.5, 0x9d9890, [0.06, 1.02, -0.2]); g.box(0.4, 0.52, 0.42, 0xa8a39a, [0, 1.72, -0.16]); g.box(0.46, 0.18, 0.62, 0x86827b, [0.02, 1.98, -0.08]); // him
  g.ball(0.15, 0x24221f, MIC); g.box(0.24, 0.24, 0.24, 0x3b3936, [MIC[0] - 0.2, MIC[1] - 0.16, MIC[2] + 0.02], { turn: [0, 0.5, 0.2] }); g.tube(0.02, 0.02, 1.5, 0x4a4844, [-1.35, 1.12, 0.85], { turn: [0, 0, 1.32] });
  // The film lamp: something you can point at, with the light coming out of it
  const lamp = g.tube(0.16, 0.2, 0.34, 0x2c2a27, [0, 0, 0]);
  const face = g.tube(0.15, 0.15, 0.02, 0xffe2b0, [0, 0, 0], { glow: 2.2 });
  const stand = g.tube(0.02, 0.02, 2.4, 0x2c2a27, [0, 0, 0]);
  const key = g.lamp([2, 2.5, 2], [0, 1.4, -0.3], 46, { angle: 0.62 });
  const bounce = g.lamp([-3, 2.6, 2.6], [0, 1.2, -0.6], 5, { angle: 0.8, tint: 0xbfd0ea, size: 256 });
  bounce.castShadow = false;
  let track; let turn; let back = 1; let shown = NaN;
  return {
    scene, camera, exposure: 1,
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      back = Math.max(1, 1.28 / (w / h));
      const m = MIC;
      track = dolly([
        [0, [0.5, 1.75, 6.4], [0.1, 1.45, -0.4], 28], [1, [0.35, 1.5, 3.5], [0.02, 1.42, -0.4], 32], [2, [-0.42, 1.42, 3.1], [0, 1.4, -0.4], 35], [3, [-0.55, 1.35, 2.7], [-0.1, 1.3, -0.4], 35],
        [3.55, [m[0] + 0.03, m[1] + 0.08, m[2] + 0.95], [m[0], m[1], m[2]], 40], [4, [m[0], m[1] + 0.01, m[2] + 0.19], [m[0], m[1], m[2] - 0.1], 40],
      ], beat);
      turn = fader([[0, -0.9], [1, -0.7], [2, 0.8], [4, 0.9]], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved) return false;
      shown = p.x;
      shoot(camera, track, p.x, { back: mix(back, 1, smooth(0, 0.7, p.exit)), dx: hand.lx * 0.12 * (1 - p.exit) });
      const a = turn(p.x) + hand.x * 3.4;
      const x = Math.sin(a) * 2.5; const z = 0.5 + Math.cos(a) * 1.55; const y = 2.35;
      key.position.set(x, y, z);
      lamp.position.set(x, y, z); lamp.lookAt(0, 1.4, -0.3); lamp.rotateX(Math.PI / 2);
      face.position.set(x, y, z); face.quaternion.copy(lamp.quaternion); face.translateY(0.18);
      stand.position.set(x, y - 1.35, z);
      return true;
    },
    cutAt: () => [0, 0],
    off: () => g.strike(),
  };
}
