/** Shot 6. You take this one. Gray boxes: the curtain, the guests, then the same moment as a print, then as a print on a theater screen. */
import { Group } from 'three';
import { mix, smooth } from '../mark.js';
import { dolly, fader, shoot } from './gear.js';
import { gray } from './gray.js';

export default async function ball({ hand }) {
  const g = gray();
  const { scene, camera } = g;
  g.floor(20, 9, 0x6d675d);
  const folds = new Group(); scene.add(folds);
  for (let i = 0; i < 44; i += 1) g.tube(0.16, 0.16, 5, i % 2 ? 0x9a835a : 0x8d784f, [(i - 21.5) * 0.24, 2.5, -1.3 + (i % 3) * 0.06], { into: folds });
  // Thirteen people's worth of space, two rows deep
  [-3, -2.6, -2.1, -1.75, -1.35, -0.95, -0.35, 0.1, 0.55, 1, 1.5, 2.1, 2.7].forEach((x, i) => { const tall = 1.36 + ((i * 37) % 5) * 0.05; const z = i % 2 ? 0 : -0.45; g.box(0.4, tall, 0.28, 0x7d786f, [x, tall / 2, z]); g.box(0.2, 0.26, 0.2, 0xa29c91, [x, tall + 0.16, z]); });
  [-4, 3.8].forEach((x) => { g.box(0.8, 1.1, 0.8, 0xc6c1b6, [x, 0.55, 0.2]); g.ball(0.72, 0x5f5c57, [x, 1.75, 0.2]); });
  // Around it: the white border of a 4 by 6 print, then the black wall and the curtains of a theater
  const print = new Group(); print.position.set(0, 1.95, 2.6); scene.add(print);
  const edge = (w, h, t, d, tone, z, glow = 0) => { [[0, h / 2 + t / 2, w + t * 2, t], [0, -h / 2 - t / 2, w + t * 2, t], [-w / 2 - t / 2, 0, t, h], [w / 2 + t / 2, 0, t, h]].forEach(([x, y, a, b]) => g.box(a, b, d, tone, [x, y, z], { into: print, glow })); };
  edge(6.6, 4.4, 0.3, 0.02, 0xf0ece2, 0, 0.75);
  edge(7.2, 5, 9, 0.1, 0x0d0c0a, -0.03);
  const left = new Group(); const right = new Group(); print.add(left, right);
  for (let i = 0; i < 26; i += 1) [left, right].forEach((s, k) => g.tube(0.3, 0.3, 12, i % 2 ? 0x8a6a2c : 0x7a5d26, [(k ? 1 : -1) * (i * 0.42 + 0.21), 0, 1.4 + (i % 2) * 0.12], { into: s }));
  g.lamp([-3.6, 5.2, 7], [0, 1.4, 0], 240, { angle: 0.55 });
  const house = g.lamp([0, 9, 17], [0, 2, 3], 420, { angle: 0.7, tint: 0xffdfae, size: 512 }); house.castShadow = false;
  let track; let part; let shown = NaN; let back = 1;
  return {
    scene, camera, exposure: 1,
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      back = Math.max(1, 1.5 / (w / h));
      const far = (d) => 2.6 + d * back;
      track = dolly([
        [0, [0, 1.9, 0.2], [0, 1.9, -2], 35], [1, [0.3, 1.6, 2.4 + 2.4 * back], [0, 1.45, 0], 35], [1.42, [0, 1.75, 2.4 + 2.6 * back], [0, 1.75, 0], 35], [1.7, [0, 1.95, far(8)], [0, 1.95, 2.6], 35], [2, [0, 1.95, far(15)], [0, 1.95, 2.6], 35], [4, [0, 1.95, far(16.5)], [0, 1.95, 2.6], 35],
      ], beat);
      part = fader([[0, 1], [2.02, 1], [3.4, 0], [4, 0]], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved) return false;
      shown = p.x;
      shoot(camera, track, p.x, { dx: hand.lx * 0.3 * (1 - p.shot) });
      const o = part(p.x);
      left.position.x = -mix(0, 5.2, o); right.position.x = mix(0, 5.2, o);
      house.intensity = 60 + 360 * smooth(0.45, 0.8, p.shot);
      return true;
    },
    cutOut: () => 0,
    off: () => g.strike(),
  };
}
