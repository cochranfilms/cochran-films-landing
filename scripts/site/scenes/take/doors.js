/** Shot 3. Eight doors. Gray boxes: a round studio, eight tall doorways, a figure's worth of space in each, and one soft strobe. */
import { Group, PointLight } from 'three';
import { mix, smooth } from '../mark.js';
import { dolly, fader, shoot } from './gear.js';
import { gray } from './gray.js';

const N = 8;
const R = 4.6;

export default async function doors({ hand }) {
  const g = gray();
  const { scene, camera } = g;
  g.floor(30, 30, 0x6a665f);
  const ring = new Group();
  scene.add(ring);
  for (let i = 0; i < N; i += 1) {
    const d = new Group();
    d.rotation.y = -(i / N) * Math.PI * 2;
    ring.add(d);
    const z = -R;
    g.box(1.15, 3.6, 0.3, 0xa39e95, [-1.42, 1.8, z], { into: d }); g.box(1.15, 3.6, 0.3, 0xa39e95, [1.42, 1.8, z], { into: d }); g.box(1.7, 0.7, 0.3, 0xa39e95, [0, 3.25, z], { into: d });
    g.box(1.7, 2.9, 0.06, [0xc9bfae, 0xb9b1a4, 0xcfc8bc, 0xc2b7a4][i % 4], [0, 1.45, z - 1.5], { into: d });
    g.box(0.6, 0.95, 0.36, 0x8a857c, [0, 1.0, z - 0.75], { into: d }); g.box(0.27, 0.36, 0.28, 0x9a958b, [0, 1.68, z - 0.72], { into: d });
    if (i === 0) { g.box(1.5, 0.07, 0.7, 0xd6d0c4, [0, 0.72, z - 0.2], { into: d }); g.box(0.62, 0.42, 0.025, 0xb9b4ab, [0.34, 0.97, z + 0.02], { into: d, turn: [-0.12, 0.12, 0] }); }
  }
  const strobe = new PointLight(0xfff2dc, 0, 9, 1.4);
  strobe.position.set(0, 2.5, -2.4);
  scene.add(strobe);
  const key = g.lamp([0.6, 5.4, 0.4], [0, 1.2, -4.6], 62, { angle: 0.72, tint: 0xffe8c8 });
  let track; let spin; let shown = NaN; let last = 0; let flash = 0; let rest = 0;
  return {
    scene, camera,
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      const tall = w / h < 0.9;
      const b = tall ? 1.4 : 0;
      track = dolly([
        [0, [0, 1.6, 0.6 + b], [0, 1.5, -R], 24], [1, [0, 1.58, 0.9 + b], [0, 1.45, -R], 26], [2, [0, 1.55, 0.3 + b], [0, 1.4, -R], 28], [3, [0, 1.5, 0 + b], [0, 1.35, -R], 28],
        [3.6, [0.25, 1.12, -3.4], [0.34, 1, -R], 35], [4, [0.35, 0.99, -R + 0.34], [0.34, 0.98, -R], 40],
      ], beat);
      spin = fader([[0, -0.4], [1, 0], [2, N], [4, N]], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved && flash < 0.002) return false;
      shown = p.x;
      shoot(camera, track, p.x, { dx: hand.lx * 0.5 * (1 - p.exit) });
      const drag = hand.x * 5 * (1 - smooth(0, 0.4, p.exit));
      const turn = mix(spin(p.x) + drag, Math.round(spin(p.x) + drag) , 0) ;
      ring.rotation.y = (turn / N) * Math.PI * 2;
      // One soft pop as each door comes past, and never more than two in a second
      const door = Math.round(turn);
      rest -= dt;
      if (door !== last) { last = door; if (rest <= 0 && dt > 0) { flash = 1; rest = 0.5; } }
      flash *= Math.exp(-dt * 7);
      strobe.intensity = flash * 26;
      key.intensity = 62 + flash * 24;
      return true;
    },
    cutIn: (k) => 1 - smooth(0, 0.55, k),
    off: () => g.strike(),
  };
}
