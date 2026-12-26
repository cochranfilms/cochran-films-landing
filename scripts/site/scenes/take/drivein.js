/** Shot 5. The drive in. Gray boxes: the neighborhood from the air, dusk coming down, and six screens standing in the trees. */
import { AmbientLight, Color, InstancedMesh, ConeGeometry, BoxGeometry, Matrix4, MeshStandardMaterial, PointLight, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { dice, smooth } from '../mark.js';
import { dolly, shoot } from './gear.js';
import { gray } from './gray.js';

const SPOTS = [[-60, -40, 0.5], [35, -85, -0.15], [115, -20, -0.9], [-95, 45, 1], [80, 60, -2.4], [0, 25, 0.1]];

export default async function drivein({ hand, picture }) {
  const g = gray({ ground: 0x1a1613 });
  const { scene, camera } = g;
  g.floor(1600, 1600, 0x4c4a44);
  const next = dice(41);
  const m = new Matrix4();
  const many = (geo, tone, n, make) => { const i = new InstancedMesh(geo, new MeshStandardMaterial({ color: tone, roughness: 0.95 }), n); for (let k = 0; k < n; k += 1) { make(m); i.setMatrixAt(k, m); } i.castShadow = true; i.receiveShadow = true; scene.add(i); return i; };
  const far = () => { for (let t = 0; t < 40; t += 1) { const x = (next() - 0.5) * 760; const z = (next() - 0.5) * 760; if (SPOTS.every(([a, b]) => Math.hypot(a - x, b - z) > 34)) return [x, z]; } return [500, 500]; };
  many(new BoxGeometry(46, 20, 36), 0x8c877e, 34, (o) => { const [x, z] = far(); o.makeRotationY(next() * 6).setPosition(x, 10, z); });
  many(new ConeGeometry(10, 34, 7), 0x3f3e39, 420, (o) => { const [x, z] = far(); const s = 0.7 + next() * 0.7; o.makeScale(s, s, s).setPosition(x, 17 * s, z); });
  const screens = SPOTS.map(([x, z, a]) => {
    g.box(42, 25, 1.4, 0x2a2825, [x, 21, z], { turn: [0, a, 0] });
    g.box(40, 23, 0.4, 0xbfb8aa, [x + Math.sin(a) * 0.9, 21, z + Math.cos(a) * 0.9], { turn: [0, a, 0], glow: 1 });
    const l = new PointLight(0xffe6bd, 0, 90, 1.3); l.position.set(x + Math.sin(a) * 16, 15, z + Math.cos(a) * 16); scene.add(l);
    return l;
  });
  const sky = new AmbientLight(0xcfd6e2, 1.5); scene.add(sky);
  const sun = g.lamp([-420, 420, 260], [0, 0, 0], 9e5, { angle: 0.75, tint: 0xffe3b8 });
  sun.decay = 1.6; sun.shadow.camera.near = 100; sun.shadow.camera.far = 1400;
  // It opens on the real photo from the air, and the gray set comes up underneath it
  const map = await picture('/assets/real-estate/exterior-02.webp');
  const plate = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { map: { value: map }, on: { value: 1 }, fit: { value: 1 }, grow: { value: 1 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vP; uniform sampler2D map; uniform float on; uniform float fit; uniform float grow; void main(){ vec2 k = fit > 1. ? vec2(1., 1. / fit) : vec2(fit, 1.); gl_FragColor = vec4(texture2D(map, vP * k * .5 / grow + .5).rgb, on);\n#include <colorspace_fragment>\n}',
  }));
  plate.renderOrder = 90; plate.frustumCulled = false; scene.add(plate);
  const day = new Color(0x8d949c); const dusk = new Color(0x120d0c); const bg = /** @type {Color} */ (scene.background);
  let track; let shown = NaN;
  return {
    scene, camera, textures: () => [map],
    size(w, h, beat) {
      camera.aspect = w / h; camera.updateProjectionMatrix();
      plate.material.uniforms.fit.value = (w / h) / (map.image.width / map.image.height);
      const s = Math.max(1, 1.2 / (w / h));
      track = dolly([
        [0, [126, 349, 222], [10, 0, 60], 24], [1, [40, 330, 330], [0, 0, 20], 24], [1.45, [-190, 190 * s, 270], [0, 10, 0], 28], [2, [-60, 78 * s, 215 * s], [10, 18, 0], 32], [3, [40, 60 * s, 190 * s], [20, 20, -10], 35], [4, [70, 52, 150], [30, 26, -20], 35],
      ], beat);
      shown = NaN;
    },
    pose(p, dt, moved) {
      if (p.x === shown && !moved) return false;
      shown = p.x;
      shoot(camera, track, p.x, { dx: hand.lx * 26 + hand.x * 130, dy: hand.ly * -12 });
      const u = plate.material.uniforms; u.on.value = 1 - smooth(0.15, 1.12, p.b); u.grow.value = 1; plate.visible = u.on.value > 0.002;
      const t = smooth(1.05, 1.8, p.b);
      bg.copy(day).lerp(dusk, t); sky.intensity = 1.5 - 1.28 * t; sun.intensity = 9e5 * (1 - t) ** 2;
      screens.forEach((l) => { l.intensity = 5200 * t; });
      return true;
    },
    cutIn: () => 0,
    off: () => { map.dispose(); g.strike(); },
  };
}
