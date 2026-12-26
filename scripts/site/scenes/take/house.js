/** Shot 4. The blueprint stands up. Gray boxes: the plan on a table, the walls coming up at their real sizes, the roof, and the way out through it. */
import { Group } from 'three';
import { smooth } from '../mark.js';
import { dolly, shoot } from './gear.js';
import { gray } from './gray.js';
import { ONE, TWO } from './plan.js';

export default async function house({ hand }) {
  const g = gray();
  const { scene, camera } = g;
  g.box(170, 3, 110, 0x3a342c, [0, -1.6, 18]);
  g.box(80, 0.1, 60, 0xe8e2d5, [-1.5, 0, 18.5]);
  const floors = [ONE, TWO].map((walls, f) => { const on = new Group(); scene.add(on); walls.forEach(([k, x0, z0, x1, z1]) => { if ('wbh'.includes(k)) g.box(x1 - x0, k === 'h' ? 3.5 : 8, z1 - z0, f ? 0xb9b3a8 : 0xa8a298, [(x0 + x1) / 2, k === 'h' ? 1.75 : 4, (z0 + z1) / 2], { into: on }); }); return on; });
  const roof = new Group(); scene.add(roof); g.box(48, 5, 41, 0x6f7274, [-1.6, 2.5, 16.5], { into: roof });
  g.lamp([-62, 62, 58], [0, 0, 16], 26000, { angle: 0.7 });
  let track; let back = 1; let shown = NaN;
  return {
    scene, camera,
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      back = Math.max(1, 1.32 / (w / h));
      track = dolly([
        [0, [-1, 9, 18.6], [-1, 0, 18.5], 35], [1, [-6, 96, 44], [-1.5, 0, 18], 35], [1.3, [-46, 58, 92], [-1.5, 3, 17], 35], [1.55, [-34, 34, 100], [-1.5, 8, 16], 35], [1.8, [22, 26, 104], [-1.5, 8, 16], 38], [2, [-30, 26, 100], [-1.5, 9, 16], 38], [3, [-34, 32, 94], [-1.5, 10, 16], 35],
        [3.4, [-3, 30, 20], [-1.5, 0, 16], 28], [4, [126, 349, 222], [10, 0, 60], 24],
      ], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved) return false;
      shown = p.x;
      shoot(camera, track, p.x, { back: 1 + (back - 1) * (1 - p.exit), dx: hand.x * 70 * (1 - p.exit) });
      floors[0].scale.y = Math.max(0.002, smooth(0.08, 0.36, p.shot));
      floors[1].visible = p.shot > 0.36; floors[1].position.y = 9.1 + 30 * (1 - smooth(0.36, 0.52, p.shot));
      roof.visible = p.shot > 0.52; roof.position.y = 17.2 + 34 * (1 - smooth(0.52, 0.66, p.shot)) + 30 * smooth(0, 0.35, p.exit) * (1 - smooth(0.45, 0.62, p.exit));
      return true;
    },
    cutIn: (k) => 1 - smooth(0, 0.4, k),
    cutOut: () => 0,
    off: () => g.strike(),
  };
}
