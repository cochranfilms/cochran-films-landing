import { add, at, between, chain, cross, dot, inverse, mix, move, mul, scale, size, sub, times, turn, unit, type Mat, type Vec } from './math';
import type { Arm, Pose, Who } from './pose';

/** Rings along an arm or a leg, and points around each ring. */
export const RINGS = 40;
export const SIDES = 18;

export type Tube = { points: Vec[]; radius: number[]; length: number[]; ridged: boolean };
/** One thing to draw. `paint` replaces the first color of a part, so one hand model fits both of them. */
export type Item = { part: string; m: Mat; paint?: 'white' | 'black'; tint?: Vec };
export type Drawing = { who: Who; items: Item[]; tubes: Tube[]; eyes: number[]; lens: number[]; /** Where a hat or a scarf goes. The Operator's head is his body. */ body: Mat; head: Mat };

const HIPS = { byte: 3.55, operator: 4.95 } as const;

/** Where the body is, before the character is put in its spot. */
export function bodyFrame(who: Who, p: Pose): Mat {
  const side = 1 / Math.sqrt(p.squash);
  return chain(turn(0, 0, p.yaw), move(p.shiftX, p.shiftY, HIPS[who] + p.bob), turn(p.leanX, p.leanY, p.tilt), scale(side, side, p.squash));
}

/** The elbow or knee for a shoulder and a hand, bending toward `pole`. */
function joint(from: Vec, to: Vec, upper: number, lower: number, pole: Vec): Vec {
  const along = sub(to, from);
  const far = size(along);
  const stretch = Math.max(1, far / ((upper + lower) * 0.995));
  const [u, l] = [upper * stretch, lower * stretch];
  const a = (u * u - l * l + far * far) / (2 * far);
  const out = Math.sqrt(Math.max(u * u - a * a, 0));
  const dir = unit(along);
  const p = unit(pole);
  return add(add(from, times(dir, a)), times(unit(sub(p, times(dir, dot(p, dir)))), out));
}

/** A soft bend through the joint, as evenly spaced points. */
function limb(a: Vec, b: Vec, c: Vec, soft: number, radius: (t: number, l: number) => number, ridged: boolean): Tube {
  const p = between(a, b, 1 - soft * 0.75);
  const q = between(c, b, 1 - soft * 0.75);
  const raw: Vec[] = [];
  for (let i = 0; i < 6; i++) raw.push(between(a, p, i / 6));
  for (let i = 0; i <= 20; i++) { const t = i / 20; raw.push(add(add(times(p, (1 - t) ** 2), times(b, 2 * t * (1 - t))), times(q, t * t))); }
  for (let i = 1; i <= 6; i++) raw.push(between(q, c, i / 6));
  const along = [0];
  for (let i = 1; i < raw.length; i++) along.push(along[i - 1] + size(sub(raw[i], raw[i - 1])));
  const total = along[along.length - 1];
  const tube: Tube = { points: [], radius: [], length: [], ridged };
  let j = 0;
  for (let i = 0; i < RINGS; i++) {
    const l = (total * i) / (RINGS - 1);
    while (j < along.length - 2 && along[j + 1] < l) j++;
    tube.points.push(between(raw[j], raw[j + 1], (l - along[j]) / Math.max(along[j + 1] - along[j], 1e-6)));
    tube.radius.push(radius(i / (RINGS - 1), l));
    tube.length.push(l);
  }
  return tube;
}
const moved = (tube: Tube, m: Mat): Tube => ({ ...tube, points: tube.points.map((p) => at(m, p)) });

/** A hand at a wrist: fingers along `f`, palm facing `n`. */
function handFrame(wrist: Vec, a: Arm, side: number): Mat {
  const z = unit(a.f);
  const y = times(unit(sub(a.n, times(z, dot(a.n, z)))), -1);
  const x = cross(y, z);
  // The model is one hand. The other is its mirror.
  return mul(new Float32Array([...x, 0, ...y, 0, ...z, 0, ...wrist, 1]), scale(-side * a.size, a.size, a.size));
}

/** Everything there is to draw for one pose, standing at `spot`. */
export function draw(who: Who, p: Pose, spot: Mat): Drawing {
  const byte = who === 'byte';
  const ground = mul(spot, turn(0, 0, p.yaw));
  const local = mul(inverse(turn(0, 0, p.yaw)), bodyFrame(who, p));
  const body = mul(ground, local);
  const head = byte ? chain(body, move(0, -0.1, 3.5), turn(p.nod, p.roll, p.turn), move(0, 0, 2.6)) : body;
  const items: Item[] = [];
  const tubes: Tube[] = [];

  if (byte) {
    items.push({ part: 'byte-torso', m: body });
    items.push({ part: 'byte-head', m: head });
  } else {
    items.push({ part: 'op-body', m: body });
    items.push({ part: 'op-reel-0', m: chain(body, move(-1.02, -0.05, 7.47), turn(0, p.reel, 0)) });
    items.push({ part: 'op-reel-1', m: chain(body, move(1.85, 0.7, 7.25), turn(0, p.reel * 1.2, 0)) });
    const lens = mul(body, move(-0.02, -2.25, 2.87));
    items.push({ part: 'op-lens', m: lens });
    // A blink brings the brow down a little, the way a real one does.
    items.push({ part: 'op-brow', m: chain(lens, move(0.02, -0.42, 1.24 + p.brow - 0.34 * p.blink), turn(0, -5 + p.browTilt, 0)) });
  }

  for (const s of [-1, 1]) {
    const i = s < 0 ? 0 : 4;
    const [fx, fy, fz, fr] = p.feet.slice(i, i + 4);
    const hip = at(local, byte ? [0.92 * s, 0, 0.55] : [1.35 * s, 0, 0]);
    const ankle: Vec = byte ? [fx, fy + 0.1, fz + 1.5] : [fx, fy + 0.35, fz + 1.9];
    const slack = Math.max(0, (byte ? 2.6 : 2.9) - size(sub(hip, ankle)));
    const knee = add(between(hip, ankle, 0.5), [0, -slack * (byte ? 0.6 : 0.7), 0]);
    tubes.push(moved(limb(hip, knee, ankle, 0.72, byte ? (t) => 0.86 + 0.08 * t : () => 0.6, !byte), ground));
    items.push({ part: byte ? 'byte-boot' : 'op-shoe', m: chain(ground, move(fx, fy, fz), turn(0, 0, fr)) });

    const a = s < 0 ? p.left : p.right;
    const shoulder: Vec = byte ? [1.32 * s, 0, 2.98] : [2.5 * s, 0.35, 1.75];
    const elbow = joint(shoulder, a.hand, byte ? 1.62 : 2.15, byte ? 1.5 : 2, a.pole);
    tubes.push(moved(limb(shoulder, elbow, a.hand, byte ? 0.72 : 0.95, byte ? (t) => 0.72 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.05)) + 0.06 * t : () => 0.56, !byte), body));
    const f = unit(a.f);
    items.push({ part: `hand-${a.grip}`, m: mul(body, handFrame(sub(a.hand, times(f, byte ? 0.12 : 0.05)), a, s)), paint: byte ? 'white' : 'black' });
    if (!byte) items.push({ part: 'op-cuff', m: mul(body, handFrame(sub(a.hand, times(f, 0.02)), { ...a, size: 1 }, s)) });
  }
  for (const prop of p.props) items.push({ part: prop.part, m: chain(prop.on === 'body' ? body : spot, prop.m, scale(prop.size ?? 1)), tint: prop.tint });

  // A blink closes the eye to a thin, slightly wider line.
  const eyes: number[] = [];
  for (const k of [0, 7]) {
    const [ax, az, cx, cz, bx, bz, r] = p.eyes.slice(k, k + 7);
    const b = p.blink;
    const wide = 0.24 * b * (Math.abs(ax - bx) < 0.4 ? 1 : 0);
    const x = p.lookX + (k ? 0.92 : -0.92);
    const z = p.lookZ + 0.08;
    eyes.push(x + ax - wide, z + az * (1 - b), x + cx, z + cz * (1 - b), x + bx + wide, z + bz * (1 - b), mix(r, 0.1, b));
  }
  return { who, items, tubes, eyes, lens: [p.lookX, p.lookZ, 0.72 * p.pupil, p.blink, p.lid], body, head };
}
