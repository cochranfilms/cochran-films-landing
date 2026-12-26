/** Gray boxes. Stand-ins that are the right size and in the right place, so the camera path can be timed before anything is painted. */
import { AmbientLight, BoxGeometry, Color, CylinderGeometry, Mesh, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, Scene, SphereGeometry, SpotLight } from 'three';
import { strike } from './gear.js';

export function gray({ ground = 0x0b0a08, fog = 0 } = {}) {
  const scene = new Scene();
  scene.background = new Color(ground);
  const camera = new PerspectiveCamera(37, 1, 0.03, 900);
  const mats = new Map();
  const mat = (tone, glow = 0) => { const k = `${tone}|${glow}`; if (!mats.has(k)) mats.set(k, new MeshStandardMaterial({ color: tone, roughness: 0.92, ...(glow ? { emissive: tone, emissiveIntensity: glow } : {}) })); return mats.get(k); };
  const add = (geo, tone, at, { turn = [0, 0, 0], glow = 0, into = scene, cast = true } = {}) => { const m = new Mesh(geo, mat(tone, glow)); m.position.set(at[0], at[1], at[2]); m.rotation.set(turn[0], turn[1], turn[2]); m.castShadow = cast && !glow; m.receiveShadow = true; into.add(m); return m; };
  scene.add(new AmbientLight(0xfff1dc, 0.3));
  return {
    scene, camera, fog,
    box: (w, h, d, tone, at, o) => add(new BoxGeometry(w, h, d), tone, at, o),
    ball: (r, tone, at, o) => add(new SphereGeometry(r, 28, 20), tone, at, o),
    tube: (r, r2, h, tone, at, o) => add(new CylinderGeometry(r, r2, h, 28), tone, at, o),
    floor: (w, d, tone, y = 0) => add(new PlaneGeometry(w, d), tone, [0, y, 0], { turn: [-Math.PI / 2, 0, 0], cast: false }),
    lamp(at, to, power, { tint = 0xffdca8, angle = 0.6, size = 1024 } = {}) {
      const l = new SpotLight(tint, power, 0, angle, 0.6, 1.4);
      l.position.set(at[0], at[1], at[2]);
      l.target.position.set(to[0], to[1], to[2]);
      l.castShadow = true;
      l.shadow.mapSize.set(size, size);
      l.shadow.bias = -0.0006;
      l.shadow.radius = 5;
      scene.add(l, l.target);
      return l;
    },
    strike: () => strike(scene, [...mats.values()]),
  };
}
