/**
 * Puts a hand on a real spot. A pose says where a wrist is as seen from his chest. This turns a spot in the room into that,
 * so a fingertip that has to be on a sheet of paper is on it, however he bends and turns.
 *
 *   touch(s, { R: { tip: [1.2, 0, 1.6], f: [0, -0.8, 0.6], q: [0, -0.6, -0.8], c: 1, i: 0, t: 0.3 } })
 *
 * f is where the fingers point and q where the palm faces, both in the room. Then one of:
 *   tip:  the end of his pointing finger touches this spot
 *   palm: the middle of his palm lies on this spot
 */
import { Euler, Matrix4, Quaternion, Vector3 } from 'three';

const HIP = 1.02;
/** From the wrist: along the fingers, toward the thumb, toward the palm. The pointing finger's last joint, and how thick it is. */
const TIP = { along: 0.795, side: 0.235, up: 0.012, r: 0.1415 };
const PALM = { along: 0.313, r: 0.271 };

export function touch(s, spots) {
  const sq = 1 + s.sq;
  const chest = new Matrix4().makeRotationY(s.ry).multiply(new Matrix4().compose(new Vector3(s.x, HIP + s.y + s.up - (1 - sq) * 0.35, 0), new Quaternion().setFromEuler(new Euler(s.lx, s.by, s.lz)), new Vector3(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq))));
  const back = chest.clone().invert();
  for (const [k, w] of Object.entries(spots)) {
    const h = s[k];
    const f = new Vector3(...w.f).normalize();
    const q = new Vector3(...w.q);
    q.addScaledVector(f, -q.dot(f)).normalize();
    const thumb = new Vector3().crossVectors(f, q).multiplyScalar(k === 'L' ? 1 : -1);
    const p = new Vector3(...(w.tip || w.palm));
    if (w.tip) {
      // The end of the finger is round: its middle is one radius back from the thing it touches
      const n = new Vector3(...(w.n || [0, 1, 0]));
      p.addScaledVector(n, TIP.r).addScaledVector(f, -TIP.along).addScaledVector(thumb, -TIP.side).addScaledVector(q, -TIP.up);
    } else p.addScaledVector(q, -PALM.r).addScaledVector(f, -PALM.along);
    h.p = p.applyMatrix4(back).toArray();
    h.f = f.transformDirection(back).toArray();
    h.q = q.transformDirection(back).toArray();
    for (const key of ['e', 'c', 'i', 't']) if (w[key] !== undefined) h[key] = w[key];
  }
}
