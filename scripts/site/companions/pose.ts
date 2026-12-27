import { mix, type Mat, type Vec } from './math';

export type Who = 'byte' | 'operator';
export type Grip = 'open' | 'mitt' | 'flat' | 'grip' | 'fist' | 'point';

/** One arm: where the hand is, where the fingers point, which way the palm faces and where the elbow goes. */
export type Arm = { hand: Vec; f: Vec; n: Vec; pole: Vec; size: number; grip: Grip };

/** Something they hold or that stands by them. It moves with the body, or stays on the floor. */
export type Prop = { part: string; on: 'body' | 'floor'; m: Mat; size?: number; tint?: Vec };

/** Everything that can move, as plain numbers. Any two poses can be mixed, so every change is smooth. */
export type Pose = {
  yaw: number; leanX: number; leanY: number; tilt: number; bob: number; squash: number; shiftX: number; shiftY: number;
  /** Byte's head. The Operator's head is the body. */
  nod: number; turn: number; roll: number;
  lookX: number; lookZ: number; blink: number;
  /** The Operator's face. */
  brow: number; browTilt: number; lid: number; pupil: number; reel: number;
  /** Byte's eyes: for each, a bent line from one end to the other (three points) and how thick it is. */
  eyes: number[];
  /** For each foot: x, y, z and turn. */
  feet: number[];
  left: Arm; right: Arm;
  props: Prop[];
};

const eye = (ax: number, az: number, cx: number, cz: number, bx: number, bz: number, r: number) => [ax, az, cx, cz, bx, bz, r];
const FACE = {
  ready: eye(0, 0.35, 0, 0, 0, -0.35, 0.25),
  happy: eye(-0.475, -0.18, 0, 1.44, 0.475, -0.18, 0.15),
  soft: eye(-0.475, 0.18, 0, -1.44, 0.475, 0.18, 0.15),
  wow: eye(0, 0.05, 0, 0, 0, -0.05, 0.475),
  focus: eye(-0.245, -0.05, 0, -0.05, 0.245, -0.05, 0.18),
  big: eye(0, 0.41, 0, 0.12, 0, -0.17, 0.31),
  // The inner ends are up, the way brows go when something is wrong.
  worryLeft: eye(-0.27, -0.2, 0, 0.02, 0.27, 0.2, 0.18),
  worryRight: eye(-0.27, 0.2, 0, 0.02, 0.27, -0.2, 0.18),
  tilted: eye(-0.223, -0.064, 0, -0.12, 0.223, -0.176, 0.17),
};
export const EYES = {
  ready: [...FACE.ready, ...FACE.ready], happy: [...FACE.happy, ...FACE.happy], soft: [...FACE.soft, ...FACE.soft], wow: [...FACE.wow, ...FACE.wow],
  focus: [...FACE.focus, ...FACE.focus], worry: [...FACE.worryLeft, ...FACE.worryRight], wink: [...FACE.ready, ...FACE.happy], confused: [...FACE.big, ...FACE.tilted],
};

export const arm = (hand: Vec, grip: Grip = 'fist', f: Vec = [0, 0, -1], n: Vec = [0, -1, 0], pole: Vec = [0, 0.4, -1], size = 1.12): Arm => ({ hand, grip, f, n, pole, size });

const armAtRest = (who: Who, s: number): Arm => (who === 'byte'
  ? arm([2.35 * s, -0.35, 0.35], 'mitt', [0.05 * s, -0.1, -1], [-s, -0.25, 0], [s, 0.35, 0.2], 1.3)
  : arm([3.7 * s, -0.9, -0.7], 'fist', [-0.25 * s, -0.35, -1], [-s, -0.2, 0.1], [s, 0.4, 0.5], 1.2));

/** A pose from the few things that differ from standing still. */
export function pose(who: Who, change: Partial<Pose> = {}): Pose {
  const byte = who === 'byte';
  return {
    yaw: byte ? 22 : 28, leanX: 0, leanY: 0, tilt: 0, bob: 0, squash: 1, shiftX: 0, shiftY: 0,
    nod: 0, turn: 0, roll: -5, lookX: 0, lookZ: 0, blink: 0,
    brow: 0, browTilt: 0, lid: 0, pupil: 1, reel: 0,
    eyes: EYES.ready,
    feet: byte ? [-1.17, 0, 0, -4, 1.17, 0, 0, 4] : [-1.55, 0.1, 0, -16, 1.55, 0.1, 0, 16],
    left: armAtRest(who, -1), right: armAtRest(who, 1), props: [],
    ...change,
  };
}

const list = (a: number[], b: number[], t: number) => a.map((x, i) => mix(x, b[i], t));
export function mixArm(a: Arm, b: Arm, t: number): Arm {
  const other = a.grip !== b.grip;
  return {
    hand: list(a.hand, b.hand, t) as Vec, f: list(a.f, b.f, t) as Vec, n: list(a.n, b.n, t) as Vec, pole: list(a.pole, b.pole, t) as Vec,
    // The fingers change at the middle, while the hand is quickest and a touch smaller.
    size: mix(a.size, b.size, t) * (other ? 1 - 0.12 * Math.sin(Math.PI * t) : 1),
    grip: t < 0.5 ? a.grip : b.grip,
  };
}
const NUMBERS = ['yaw', 'leanX', 'leanY', 'tilt', 'bob', 'squash', 'shiftX', 'shiftY', 'nod', 'turn', 'roll', 'lookX', 'lookZ', 'blink', 'brow', 'browTilt', 'lid', 'pupil', 'reel'] as const;
export type Part = (typeof NUMBERS)[number];

/** Part of the way from one pose to another. What they held shrinks away while the next thing grows in. */
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  if (t <= 0) return a;
  if (t >= 1) return b;
  const out = { eyes: list(a.eyes, b.eyes, t), feet: list(a.feet, b.feet, t), left: mixArm(a.left, b.left, t), right: mixArm(a.right, b.right, t) } as Pose;
  for (const key of NUMBERS) out[key] = mix(a[key], b[key], t);
  // A full turn ends where it began, so nobody unwinds afterward.
  for (const key of ['yaw', 'reel'] as const) { const far = b[key] - a[key]; out[key] = a[key] + (far - 360 * Math.round(far / 360)) * t; }
  const sized = (props: Prop[], k: number) => (k > 0.02 ? props.map((prop) => ({ ...prop, size: (prop.size ?? 1) * k })) : []);
  // The same thing in both poses is moved, not swapped.
  const same = a.props.length === b.props.length && a.props.every((prop, i) => prop.part === b.props[i].part && prop.on === b.props[i].on);
  out.props = same
    ? a.props.map((prop, i) => ({ ...b.props[i], m: Float32Array.from(prop.m, (x, j) => mix(x, b.props[i].m[j], t)), size: mix(prop.size ?? 1, b.props[i].size ?? 1, t) }))
    : [...sized(a.props, 1 - t * 2), ...sized(b.props, t * 2 - 1)];
  return out;
}
