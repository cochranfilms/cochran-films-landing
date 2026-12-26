/** Shot 2. A film you can hold. Gray boxes: the block of frames, the blade of light, and six sealed films around it. */
import { Group } from 'three';
import { mix, smooth } from '../mark.js';
import { dolly, fader, shoot } from './gear.js';
import { gray } from './gray.js';

export default async function block({ hand }) {
  const g = gray();
  const { scene, camera } = g;
  g.floor(30, 30, 0x1b1917, -0.95);
  g.tube(1.5, 1.6, 0.24, 0x4a4743, [0, -0.83, 0]);
  const film = new Group();
  scene.add(film);
  const N = 26;
  for (let i = 0; i < N; i += 1) g.box(1.6, 0.9, 0.05, i % 2 ? 0x98938a : 0x8a857d, [0, 0, (i / (N - 1) - 0.5) * 2.5], { into: film });
  const blade = g.box(1.9, 1.24, 0.014, 0xffe9bf, [0, 0, 0], { glow: 2.6, into: film });
  const six = Array.from({ length: 6 }, (_, i) => { const a = (i / 6) * Math.PI * 2 + 0.5; return g.box(0.86, 0.48, 0.22, 0x7f7a73, [Math.cos(a) * 3.1, 0.2 + Math.sin(i * 2.1) * 0.42, Math.sin(a) * 3.1], { turn: [0, -a + Math.PI / 2, 0] }); });
  g.lamp([-3.4, 4.6, 3], [0, 0, 0], 78, { angle: 0.6 });
  let track; let run; let spin; let back = 1; let shown = NaN;
  return {
    scene, camera,
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      back = Math.max(1, 1.5 / (w / h));
      track = dolly([
        [0, [0.4, 0.1, 2.6], [0, 0, 0], 40], [1, [2.7, 0.85, 4.2], [0, 0, 0], 35], [1.55, [4.3, 0.7, 2.2], [0, 0, 0], 35], [2, [4.6, 0.9, 0.7], [0, 0, 0], 35], [3, [3.9, 0.7, 1.2], [0, 0, 0], 35],
        [3.6, [1.7, 0.1, 0.35], [0, 0, 0.1], 40], [4, [0.99, 0.01, 0.12], [0, 0, 0.12], 45],
      ], beat);
      run = fader([[0, 0.45], [1, 0.42], [1.5, -0.42], [2, 0.3], [3, 0.05], [4, 0.048]], beat);
      spin = fader([[0, 0], [2, 0.25], [4, 0.25]], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved) return false;
      shown = p.x;
      shoot(camera, track, p.x, { back: mix(back, 1, smooth(0, 0.8, p.exit)), dy: -hand.ly * 0.2 * (1 - p.exit) });
      film.rotation.y = (spin(p.x) - 0.25 + hand.x * 2.4) * (1 - smooth(0, 0.6, p.exit));
      blade.position.z = run(p.x) * 2.5;
      six.forEach((b, i) => { b.position.y = 0.2 + Math.sin(i * 2.1 + p.x * 0.8) * 0.42; });
      return true;
    },
    off: () => g.strike(),
  };
}
