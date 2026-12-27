import { at, back, chain, clamp, dice, ease, hold, inverse, mix, mul, move as shift, placed, scale, TAU, turn, type Mat, type Vec } from './math';
import { arm, EYES, pose, type Pose, type Prop, type Who } from './pose';
import { bodyFrame } from './rig';

/**
 * What they do. Each move is one take: `t` runs from 0 to 1 and ends where it began, and `e` is how much
 * energy is in it, from 0 (standing there with it) to 1 (the full performance). The person who calls it
 * decides when a take starts and how long they rest between two, so nothing here ever loops by itself.
 */
export type Move = {
  who: Who;
  /** Seconds one take lasts. */
  take: number;
  /** Where in the take they rest: the moment that says best what this is about. */
  rest: number;
  /** How many takes make a performance. */
  takes?: number;
  play: (t: number, e: number) => Pose;
};

const S = (t: number, p = 0) => Math.sin(TAU * (t + p));
const bump = (t: number, middle: number, width: number) => Math.max(0, 1 - Math.abs(t - middle) / width);
const body = (part: string, m: Mat, size?: number, tint?: Vec): Prop => ({ part, on: 'body', m, size, tint });
const floor = (part: string, m: Mat, size?: number, tint?: Vec): Prop => ({ part, on: 'floor', m, size, tint });
const BLUE: Vec = [0, 0.0185, 0.604];
const GREY: Vec = [0.584, 0.597, 0.672];

const PAPER: (Vec | undefined)[] = [BLUE, undefined, [0.275, 0.361, 1], GREY];
function confetti(t: number, e: number, middle: number, top: number, wide: number, count: number, seed: number, y: number, fall: number): Prop[] {
  if (e < 0.05) return [];
  const roll = dice(seed);
  const out: Prop[] = [];
  for (let i = 0; i < count; i++) {
    const [phase, x, dy, spin, from] = [roll(), middle + (roll() * 2 - 1) * wide, roll() * 3.6 - 1.4, roll() < 0.5 ? 1 : 2, roll()];
    const u = (t + phase) % 1;
    const size = Math.min(1, u * 8, (1 - u) * 7) * e;
    if (size <= 0.02) continue;
    out.push(floor(i % 3 ? 'bit' : 'dot', placed([x + 0.45 * S(u * 1.5, phase), y + dy, top + 1.2 - fall * u], [360 * (u * spin + from), 360 * (phase + u), from * 340]), size, PAPER[i % 4]));
  }
  return out;
}
const slate = (m: Mat, open: number): Prop[] => [
  body('slate', m), body('slate-stick', mul(m, shift(-1.5, 0, 0.88))), body('slate-stick', chain(m, shift(-1.5, 0, 1.36), turn(0, -open, 0))),
];

const KEYS = [0, 4, 2, 8, 8];
/** A sealed letter, from the small card every confetti bit is made of. */
const letter = (m: Mat, k: number): Prop[] => (k < 0.04 ? [] : [
  body('bit', chain(m, scale(4.1, 3, 4.6)), k, [0.93, 0.94, 0.98]),
  body('bit', chain(m, shift(-0.45, -0.1, 0.22), turn(0, 32, 0), scale(2.3, 1, 0.34)), k, GREY),
  body('bit', chain(m, shift(0.45, -0.1, 0.22), turn(0, -32, 0), scale(2.3, 1, 0.34)), k, GREY),
  body('dot', chain(m, shift(0, -0.16, -0.02), scale(1.25)), k, BLUE),
]);
/** Three dots that come up one after another beside the head of someone who is thinking, each a bit bigger. */
function dots(t: number, e: number, x: number, top: number): Prop[] {
  return [0, 1, 2].flatMap((i) => {
    const k = hold(t, 0.06 + 0.13 * i, 0.16 + 0.13 * i, 0.84, 0.95) * e;
    return k < 0.04 ? [] : [floor('dot', placed([x + [0, 0.75, 1.9][i], -1.6, top + [0, 0.95, 1.8][i] + 0.14 * S(t, -0.12 * i)]), [1.7, 2.4, 3.2][i] * k, PAPER[2])];
  });
}
/** Eyes along four lines of a page, from -1 to 1: slowly over the line, quickly back for the next one. */
const reading = (t: number, e: number) => {
  const f = (clamp(t / 0.86) * 4) % 1;
  return (f < 0.82 ? mix(-1, 1, f / 0.82) : mix(1, -1, ease((f - 0.82) / 0.18))) * hold(t, 0, 0.07, 0.8, 0.88) * e;
};
/** The Operator with fists on hips, ready for anything. */
const hip = (s: number) => arm([3 * s, -1.5, 0.35], 'fist', [-0.75 * s, -0.5, -0.3], [0, 0.2, -1], [s, 0.3, 0.1], 1.2);

/** Byte with his hands down. */
const down = (s: number) => arm([2.35 * s, -0.35, 0.35], 'mitt', [0.05 * s, -0.1, -1], [-s, -0.25, 0], [s, 0.35, 0.2], 1.3);

/** A small burst where the hands clap. It is placed from where Byte stands. */
function sparks(t: number, e: number): Prop[] {
  const h = bump(t, 0.37, 0.1) * e;
  if (h < 0.05) return [];
  return Array.from({ length: 8 }, (_, i) => {
    const a = (TAU * i) / 8;
    return floor('dot', placed([1.15 - 5.4 + Math.cos(a) * (1.5 + 0.7 * h), -3.7, 6.25 + Math.sin(a) * (1.5 + 0.7 * h)]), 0.9 * h, i % 2 ? BLUE : PAPER[2]);
  });
}
/** The point in the air where both hands meet, from where each of them stands. */
function meet(who: Who, yaw: number, x: number, y: number, side: number, u: number) {
  const stand = chain(shift(x, y, 0), turn(0, 0, yaw), shift(0, 0, who === 'byte' ? 3.55 : 4.95));
  return arm(at(inverse(stand), [1.15 + side, -3.3, 4.75]), 'open', [-0.1 * Math.sign(side) * u, -0.1, 1], [-Math.sign(side), -0.2, 0], [-Math.sign(side), 0.2, -0.6], who === 'byte' ? 1.3 : 1.2);
}

export const MOVES = {
  /* ------------------------------------------------------------------ Byte */
  'byte-ready': { who: 'byte', take: 2.4, rest: 0, play: (t, e) => pose('byte', { yaw: 22, turn: 4 + 3 * S(t) * e, roll: -6, lookX: 0.35, bob: 0.05 * S(t) * e }) },
  'byte-wave': {
    who: 'byte', take: 1.8, rest: 0.25, takes: 2,
    play: (t, e) => {
      const w = S(2 * t);
      const up = pose('byte', {
        yaw: 20, turn: 3 * S(t), roll: -5 + 3 * S(t), eyes: EYES.happy, bob: 0.06 * w, tilt: 1.5 * S(t),
        right: arm([4.75, -1.7, 4.5], 'open', [0.12 + 0.42 * w, -0.05, 1], [0, -1, 0], [1, 0.2, -0.6], 1.3),
      });
      // Between waves the hand comes down to a small, friendly hello.
      const low = { ...up, bob: 0, right: arm([3.5, -1.7, 2.2], 'open', [0.35, -0.3, 1], [-0.1, -1, 0.1], [1, 0.2, -0.8], 1.28) };
      return { ...up, right: mixArms(low.right, up.right, e) };
    },
  },
  'byte-invoice': {
    who: 'byte', take: 2.6, rest: 0.6,
    play: (t, e) => {
      const k = S(t) * e;
      const paper = placed([3.95, -2.25, 3.35 + 0.08 * k], [-4, 5 + 2 * k, 10], 1.02);
      const paid = mix(1, back((t - 0.25) * 5) * (1 - ease((t - 0.92) * 13)), e);
      return pose('byte', {
        yaw: 14, nod: 4, turn: 16 + 2 * k, lookX: 0.45, lookZ: -0.15, eyes: EYES.happy, bob: 0.05 * k,
        right: arm([3.35, -1.7, 1.25 + 0.08 * k], 'grip', [0.2, -0.3, 1], [-0.5, -1, 0.2], [0.8, 0.4, -1], 1.25),
        left: arm([-2.35, -1, 1], 'open', [-0.75, -0.5, 0.35], [0.2, -0.8, 0.6], [-1, 0.2, -0.6], 1.25),
        props: [body('invoice', paper), body('paid', mul(paper, shift(0.62, -0.12, -1.02)), paid)],
      });
    },
  },
  'byte-calculator': {
    who: 'byte', take: 2.2, rest: 0.9, takes: 2,
    play: (t, e) => {
      const i = Math.min(4, Math.floor(t * 5));
      // The finger glides to the next key, then presses it.
      const f = t * 5 - i;
      const press = Math.max(0, Math.sin(Math.PI * clamp((f - 0.36) / 0.6))) * e;
      const key = (k: number) => [-0.58 + 0.58 * (KEYS[k] % 3), 0.12 - 0.55 * Math.floor(KEYS[k] / 3)];
      const [from, to] = [key((i + 4) % 5), key(i)];
      const [x, z] = [0, 1].map((k) => mix(from[k], to[k], ease(f / 0.4)));
      return pose('byte', {
        yaw: 8, nod: 14, turn: -4 + 2 * S(t), roll: -3, lookX: -0.1, lookZ: -0.35, eyes: t < 0.78 ? EYES.focus : EYES.happy,
        left: arm([-1.95, -2.2, 0.95], 'grip', [0.35, -0.35, 1], [0.7, -0.8, 0.1], [-1, 0.3, -0.4], 1.25),
        right: arm([x + 1.05, -3.55 - 0.45 * (1 - press), 1 + z * 0.8], 'point', [-0.62, 0.45, 0.2], [-0.3, 0.3, -1], [1, 0.2, -0.5], 1.05),
        props: [body('calc', placed([-0.62, -2.55, 1.35], [-16, 0, 4]))],
      });
    },
  },
  'byte-finance': {
    who: 'byte', take: 2.8, rest: 0.5,
    play: (t, e) => {
      const u = mix(1, hold(t, 0.08, 0.38, 0.62, 0.92), e);
      const frame = pose('byte', {
        yaw: 24, nod: 8 * u, turn: 14, roll: -4, lookX: 0.4, lookZ: -0.25 * u, eyes: u < 0.6 ? EYES.ready : EYES.happy, leanX: 3 * u,
        left: arm([-2.4, -1, 0.6], 'flat', [-0.4, -0.8, 0.2], [0, -0.2, 1], [-1, 0.3, -0.4], 1.25),
      });
      const coins: Prop[] = [];
      for (const [x, y, count, part] of [[3.9, -2.3, 5, 'coin'], [6.2, -1.5, 9, 'coin'], [5.6, -3.6, 3, 'coin-white']] as const) {
        for (let i = 0; i < count; i++) coins.push(floor(part, placed([x + 0.05 * Math.sin(i * 2.1), y, 0.2 + 0.4 * i], [0, 0, i * 25], 1.02)));
      }
      const hand = at(inverse(bodyFrame('byte', frame)), [3.45, -1.95, 3.55 + 2 * (1 - u)]);
      frame.right = arm([hand[0], hand[1], hand[2]], 'grip', [0.35, -0.1, -1], [-0.2, -1, -0.2], [1, 0.2, 0.4], 1.25);
      frame.props = [...coins, floor('coin', placed([3.9, -2.3, 2.22 + 2 * (1 - u)], [0, 10 * (1 - u), 0], 1.02))];
      return frame;
    },
  },
  'byte-receive': {
    who: 'byte', take: 3, rest: 0.02,
    play: (t, e) => {
      const k = S(t) * e;
      const dip = Math.max(0, 1 - Math.abs((t % 0.5) - 0.4) * 9) * 0.16 * e;
      const props: Prop[] = [];
      for (const phase of [0, 0.5]) {
        const u = e < 0.05 ? 0.55 : (t + phase) % 1;
        const z = 2.75 - dip + 5.2 * (1 - ease(u * 2.5));
        const size = ease(u * 9) * (1 - ease((u - 0.86) * 9)) * (e < 0.05 && phase ? 0 : 1);
        if (size > 0.02) props.push(body('file', placed([4.35 + 0.12 * S(u * 2), -2.7 + (u < 0.6 ? -0.35 : 0.15 * (u - 0.6) * 4), z + 0.35], [-8, 8 * S(u * 2) * (1 - ease(u * 2.5)), 8], 1.05), size));
      }
      return pose('byte', {
        yaw: 16, nod: -3 + 4 * S(t, 0.1) * e, turn: 14, roll: -4, lookX: 0.35, lookZ: 0.22 * S(2 * t, 0.35) * e, eyes: t % 0.5 < 0.33 && e > 0.5 ? EYES.ready : EYES.happy,
        left: arm([-2.4, -1.1, 0.7 + 0.06 * k], 'flat', [-0.4, -0.8, 0.2], [0, -0.2, 1], [-1, 0.3, -0.4], 1.25),
        right: arm([3.35, -1.7, 1.55 - dip], 'flat', [0.55, -0.8, 0.15], [-0.1, -0.1, 1], [0.6, 0.2, -1], 1.45),
        props,
      });
    },
  },
  'byte-confused': {
    who: 'byte', take: 2.4, rest: 0.35,
    play: (t, e) => {
      const k = S(3 * t) * (t < 0.72 ? 0.35 : 0) * e;
      return pose('byte', {
        yaw: 10, nod: 2, turn: -6, roll: 7 + 2 * S(t) * e, eyes: EYES.confused, lookX: 0.1, lookZ: 0.12,
        left: arm([-4.35, -1.7, 5 + 0.28 * k], 'open', [0.62, -0.1, 0.95 + 0.25 * k], [0.9, -0.1, -0.5], [-1, 0.1, -0.4], 1.2),
        right: arm([3.2, -1, 1.35 + 0.12 * S(t) * e], 'flat', [0.95, -0.45, 0.1], [-0.1, -0.15, 1], [0.6, 0.3, -1], 1.3),
      });
    },
  },
  'byte-done': {
    who: 'byte', take: 1.5, rest: 0, takes: 2,
    play: (t, e) => {
      const j = Math.abs(Math.sin(TAU * t)) * e;
      const up = 1.1 * j;
      const high = pose('byte', {
        yaw: 14, nod: -4, turn: 4 * S(t), roll: -4, eyes: EYES.happy, bob: up, squash: 1 + 0.05 * j - 0.07 * (1 - j) ** 4 * e,
        feet: [-1.17, 0, up * 0.72, -6, 1.17, 0, up * 0.72, 6],
        left: arm([-3.95, -0.4, 4.55 + 0.25 * j], 'fist', [-0.25, 0, 1], [0.2, -1, 0], [-1, 0.1, -0.5], 1.15),
        right: arm([3.95, -0.6, 4.4 + 0.25 * j], 'open', [0.25, -0.1, 1], [-0.1, -1, 0], [1, 0.1, -0.5], 1.25),
      });
      high.left = mixArms(arm([-2.55, -0.9, 1], 'fist', [0.3, -0.4, -0.4], [1, -0.2, 0], [-1, 0.2, 0.1], 1.15), high.left, e);
      high.right = mixArms(arm([3.3, -1.6, 2.1], 'open', [0.2, -0.3, 1], [-0.1, -1, 0], [1, 0.2, -0.8], 1.25), high.right, e);
      high.props = [body('medal', placed([mix(4.1, 5, e), mix(-2.2, -1.4, e), mix(5.0, 7.5, e)], [0, 0, -14], mix(0.86, 1 + 0.05 * S(2 * t), e)))];
      return high;
    },
  },
  'byte-paid': {
    who: 'byte', take: 1.7, rest: 0, takes: 2,
    play: (t, e) => {
      const j = Math.abs(Math.sin(TAU * t)) * e;
      const coin = placed([mix(3.75, 4.35, e), mix(-2.5, -1.75, e), mix(4.35, 7, e)], [90, 0, -8 + 16 * S(t) * e], mix(1.3, 1.5, e));
      return pose('byte', {
        yaw: 16, nod: -5 * e, turn: 8, roll: -6 + 3 * S(t) * e, eyes: EYES.happy, bob: 0.45 * j, squash: 1 + 0.03 * j, lookX: 0.3 * (1 - e),
        feet: [-1.17, 0, 0.2 * j, -6, 1.17, 0, 0.2 * j, 6],
        right: mixArms(arm([3.3, -1.75, 1.9], 'grip', [0.2, -0.3, 1], [-0.2, -1, 0], [0.8, 0.3, -1], 1.3), arm([4, -0.8, 4.5], 'grip', [0.2, -0.05, 1], [0, -1, 0], [1, 0.1, -0.5], 1.3), e),
        left: mixArms(arm([-2.35, -0.6, 0.6], 'fist', [0, -0.3, -1], [1, -0.2, 0], [-1, 0.3, 0.2], 1.15), arm([-2.9, -1.3, 2.6 + 0.3 * j], 'fist', [-0.3, -0.3, 1], [0.4, -1, 0], [-1, 0.2, -0.6], 1.15), e),
        props: [body('big-coin', coin), ...confetti(t, e, 0.8, 13.6, 6, 30, 5, -1.2, 13)],
      });
    },
  },
  'byte-badge': {
    who: 'byte', take: 2, rest: 0, takes: 2,
    play: (t, e) => {
      const c = 0.5 + 0.5 * Math.cos(2 * TAU * t);
      const g = 0.35 + 1.05 * (1 - c) * e;
      return pose('byte', {
        yaw: 8, nod: 3, roll: 4 * S(t) * e, eyes: EYES.happy, bob: 0.14 * (1 - c) * e, tilt: 1.5 * S(t) * e,
        left: arm([-0.35 - g, -3.2, 1.9], 'open', [0.35, -0.45, 1], [1, 0, -0.2], [-1, 0.3, -0.6], 1.2),
        right: arm([0.35 + g, -3.2, 1.9], 'open', [-0.35, -0.45, 1], [-1, 0, -0.2], [1, 0.3, -0.6], 1.2),
        props: confetti(t, e, 0, 13.3, 6, 40, 2, -1.2, 13.3),
      });
    },
  },
  /** Something is loading or saving: the blue cube turns over his palm. */
  'byte-loading': {
    who: 'byte', take: 1.9, rest: 0,
    play: (t) => pose('byte', {
      yaw: 22, turn: 6 + 2 * S(t), roll: -6, lookX: 0.35, bob: 0.05 * S(t),
      right: arm([2.85, -1.1, 2 + 0.06 * S(t)], 'flat', [1, -0.2, 0.35], [-0.2, -0.1, 1], [0.3, 0.3, -1], 1.35),
      props: [floor('cube', placed([4.95, -1.8, 7.95 + 0.16 * S(t, 0.1)], [0, 0, 47 + 90 * ease(t)]))],
    }),
  },

  /** Looking for an answer: a hand at his chin, eyes up and away, then the other way. */
  'byte-think': {
    who: 'byte', take: 3.4, rest: 0,
    play: (t, e) => {
      const side = hold(t, 0.46, 0.6, 0.88, 1) * e;
      const k = mix(0.7, 1, e);
      return pose('byte', {
        yaw: 16, nod: -7 * k, turn: 12 - 20 * side, roll: 8 * k - 13 * side, lookX: 0.4 - 0.75 * side, lookZ: 0.34 * k, eyes: EYES.ready, bob: 0.04 * S(t) * e,
        left: arm([-0.55, -2.35, 1.35], 'mitt', [0.85, -0.25, 0.1], [0.1, 0.9, 0], [-1, 0.3, -0.4], 1.2),
        right: arm([1.35, -2.75, 2.35 + 0.1 * Math.max(0, S(3 * t)) * e], 'fist', [-0.45, -0.1, 1], [-0.6, 0.6, 0.1], [1, 0.1, -0.8], 1.2),
        props: dots(t, e, 4, 10.3),
      });
    },
  },
  /** The member is typing: he leans in with a hand behind his ear, and nods along now and then. */
  'byte-listen': {
    who: 'byte', take: 3.8, rest: 0,
    play: (t, e) => {
      const yes = Math.max(0, S(3 * t)) * hold(t, 0.4, 0.48, 0.66, 0.74) * e;
      const k = mix(0.8, 1, e);
      return pose('byte', {
        yaw: 12, leanX: 3 * k, nod: 5 * k + 6 * yes, turn: 8 + 2 * S(t) * e, roll: 11 * k, eyes: EYES.ready, lookX: 0.1 + 0.08 * S(t, 0.2) * e, lookZ: -0.24,
        left: arm([-1.95, -1.9, 0.95], 'mitt', [0.7, -0.4, -0.25], [0.1, 0.9, 0], [-1, 0.3, -0.3], 1.25),
        right: arm([3.95, -2.1, 4.05 + 0.06 * S(t) * e], 'open', [-0.2, -0.05, 1], [-0.6, -0.8, 0], [1, 0.1, -0.6], 1.2),
      });
    },
  },
  /** He reads their account: down the page line by line, then back to the top. */
  'byte-review': {
    who: 'byte', take: 3, rest: 0,
    play: (t, e) => {
      const down = clamp(t / 0.86);
      const across = reading(t, e);
      const up = ease((t - 0.86) / 0.14);
      const page = placed([-0.3, -3.2, 1.7 + 0.05 * S(t) * e], [-16, 0, 3 + 1.2 * S(t) * e], 1.65);
      return pose('byte', {
        yaw: 12, nod: 9 + 5 * mix(down, 0, up) * e, turn: -4 + 3 * across, roll: -4 + 1.5 * S(t) * e, lookX: -0.08 + 0.24 * across, lookZ: -0.26 - 0.14 * mix(down, 0, up) * e, eyes: EYES.focus,
        left: arm([-2.05, -2.6, 0.95], 'grip', [0.3, -0.4, 1], [0.7, -0.8, 0.1], [-1, 0.3, -0.4], 1.25),
        right: arm([1.45, -2.6, 0.95], 'grip', [-0.3, -0.4, 1], [-0.7, -0.8, 0.1], [1, 0.3, -0.4], 1.25),
        props: [body('file', page)],
      });
    },
  },
  /** Here is your answer: one open hand held out to it. */
  'byte-present': {
    who: 'byte', take: 1.9, rest: 0,
    play: (t, e) => {
      const k = mix(0.62, 1, hold(t, 0.02, 0.3, 0.7, 0.98) * e);
      return pose('byte', {
        yaw: 14, nod: 4 * k, turn: 4 + 7 * k, roll: -4 - 5 * k, eyes: e > 0.4 ? EYES.happy : EYES.ready, lookX: 0.12 + 0.16 * k, lookZ: -0.26 * k, bob: 0.06 * S(t) * e,
        left: arm([-1.9, -1.9, 0.9], 'mitt', [0.7, -0.4, -0.25], [0.1, 0.9, 0], [-1, 0.3, -0.3], 1.25),
        right: arm([mix(2.7, 3.75, k), -2.35, mix(0.8, 1.55, k)], 'flat', [0.8, -0.55, -0.05 + 0.1 * k], [-0.1, -0.2, 1], [0.7, 0.3, -1], 1.35),
      });
    },
  },
  /** He did not get it, and says so: both hands open, head to one side. */
  'byte-unsure': {
    who: 'byte', take: 1.8, rest: 0,
    play: (t, e) => {
      const k = mix(0.55, 1, hold(t, 0.04, 0.26, 0.62, 0.96) * e);
      return pose('byte', {
        yaw: 14, nod: 2, turn: 3, roll: 11 * k, eyes: EYES.ready, lookX: 0.06, lookZ: 0.05, bob: 0.1 * k,
        left: arm([mix(-2.6, -3.35, k), -1.7, mix(0.7, 1.75, k)], 'flat', [-0.8, -0.5, 0.15], [0.1, -0.2, 1], [-0.7, 0.3, -1], 1.3),
        right: arm([mix(2.6, 3.35, k), -1.7, mix(0.7, 1.75, k)], 'flat', [0.8, -0.5, 0.15], [-0.1, -0.2, 1], [0.7, 0.3, -1], 1.3),
      });
    },
  },
  /** Emails: he types on a small laptop, sends, and the letter flies off. */
  'byte-mail': {
    who: 'byte', take: 3.2, rest: 0,
    play: (t, e) => {
      const typing = (1 - hold(t, 0.56, 0.62, 0.94, 0.99)) * mix(0.25, 1, e);
      const tap = (p: number) => 0.2 * Math.max(0, S(7 * t, p)) * typing;
      const send = bump(t, 0.63, 0.05) * e;
      const u = clamp((t - 0.64) / 0.3);
      const top = placed([0.1, -3.55, 0.95], [-12, 0, 0]);
      const up = e * ease(u * 9) * (1 - ease((u - 0.84) * 7));
      return pose('byte', {
        yaw: 14, nod: 11 - 15 * ease(u * 4) * (1 - ease((u - 0.8) * 5)) * e, turn: -3 + 9 * ease(u * 3) * (1 - ease((u - 0.75) * 4)) * e, roll: -3 + 1.5 * S(2 * t) * typing,
        lookX: -0.05 + 0.12 * S(2 * t) * typing, lookZ: -0.3 * typing + 0.35 * up, eyes: t < 0.6 || t > 0.97 ? EYES.focus : EYES.happy, bob: -0.04 * send,
        left: arm([-1.15, -2.35, 2.0 + 2 * tap(0)], 'mitt', [0.2, -0.3, -1], [0.1, 1, -0.2], [-1, 0.3, -0.4], 1.12),
        right: arm([1.3, -2.35, 2.0 + 2 * tap(0.5) - 0.25 * send], 'mitt', [-0.2, -0.3, -1], [-0.1, 1, -0.2], [1, 0.3, -0.4], 1.12),
        props: [
          body('bit', chain(placed([0.08, -2.75, 0.2], [90, 0, 0]), scale(8.2, 2.4, 5.6)), 1, GREY),
          body('bit', chain(top, scale(8.2, 2.4, 7.4)), 1, [0.86, 0.88, 0.93]),
          body('dot', chain(top, shift(0, -0.08, 0.05), scale(1.9, 1, 1.9)), 1, BLUE),
          ...letter(placed([1.3 + 3 * u, -2.6 - 0.8 * Math.sin(Math.PI * u), 1.9 + 5.2 * ease(u)], [-6, 16 * S(u * 1.5), 10]), up),
        ],
      });
    },
  },
  /** Contracts: he goes down the page and draws the line to sign on. */
  'byte-contract': {
    who: 'byte', take: 3.4, rest: 0.85,
    play: (t, e) => {
      const u = mix(1, clamp((t - 0.12) / 0.6), e);
      const back = ease((t - 0.9) * 10) * e;
      const page = placed([-0.35, -3.05, 1.75 + 0.05 * S(t) * e], [-14, 0, 4], 1.65);
      const drawn = mix(ease(u * 1.02), 0, back);
      const pen = mix(u, 0, back);
      const tip = at(page, [-0.62 + 1.2 * pen, -0.34, -0.72 + 0.12 * S(3 * t) * hold(t, 0.12, 0.2, 0.66, 0.74) * e]);
      return pose('byte', {
        yaw: 12, nod: 10, turn: -5 + 5 * pen, roll: -4, lookX: -0.18 + 0.34 * pen, lookZ: -0.34, eyes: t < 0.74 ? EYES.focus : EYES.happy,
        left: arm([-2.05, -2.45, 1.0], 'grip', [0.3, -0.4, 1], [0.7, -0.8, 0.1], [-1, 0.3, -0.4], 1.25),
        right: arm([tip[0] + 0.62, tip[1] - 0.3, tip[2] - 0.3], 'point', [-0.7, 0.4, 0.35], [-0.3, 0.3, -1], [1, 0.2, -0.5], 1.05),
        props: [body('file', page), ...(drawn > 0.03 ? [body('bit', chain(page, shift(-0.62 + 0.6 * drawn, -0.22, -0.72), scale(2.4 * drawn, 1, 0.34)), 1, BLUE)] : [])],
      });
    },
  },
  /** He needs a yes: a letter in one hand, the other up high, like a kid who knows the answer. */
  'byte-ask': {
    who: 'byte', take: 2.2, rest: 0.4, takes: 2,
    play: (t, e) => {
      const hop = Math.max(0, S(2 * t)) * hold(t, 0.05, 0.2, 0.7, 0.9) * e;
      return pose('byte', {
        yaw: 8, nod: -3, turn: 3 + 3 * S(t) * e, roll: 6 + 2 * S(t) * e, eyes: t > 0.55 && t < 0.86 && e > 0.5 ? EYES.happy : EYES.ready, lookX: 0.05, lookZ: 0.1, bob: 0.16 * hop,
        left: arm([-4 - 0.15 * hop, -0.7, 4.1 + 0.4 * hop], 'point', [-0.12 + 0.12 * S(2 * t) * e, -0.05, 1], [0.2, -1, 0], [-1, 0.1, -0.5], 1.15),
        right: arm([3.2, -2.3, 1.5 + 0.12 * S(t) * e], 'flat', [0.45, -0.85, 0.1], [-0.1, -0.1, 1], [0.6, 0.2, -1], 1.4),
        props: letter(placed([3.95, -3.3, 2.75 + 0.14 * S(t) * e], [-6, 4 * S(t) * e, 8], 1.15), 1),
      });
    },
  },
  /** Something needs help. He is sorry about it, not scared: hands together, a small shake of the head. */
  'byte-worry': {
    who: 'byte', take: 3.2, rest: 0,
    play: (t, e) => {
      const no = S(2 * t) * hold(t, 0.12, 0.24, 0.52, 0.68) * e;
      const k = mix(0.75, 1, e);
      return pose('byte', {
        yaw: 14, nod: 9 * k, turn: 10 * no, roll: 7 * k, eyes: EYES.worry, lookX: 0.12 + 0.12 * no, lookZ: -0.18 * k, bob: -0.12 * k, squash: 1 - 0.015 * k,
        left: arm([-0.72, -2.45, 1.05 + 0.05 * S(t) * e], 'mitt', [0.75, -0.3, 0.2], [0.2, 0.9, 0], [-1, 0.3, -0.3], 1.25),
        right: arm([0.78, -2.4, 1.0 + 0.05 * S(t, 0.2) * e], 'mitt', [-0.75, -0.35, 0.2], [-0.2, 0.9, 0], [1, 0.3, -0.3], 1.25),
      });
    },
  },

  /* ---------------------------------------------------------- The Operator */
  /** He needs a yes: he holds out a picture for you to check, and nods at it. */
  'operator-ask': {
    who: 'operator', take: 3, rest: 0.4,
    play: (t, e) => {
      const nod = S(2 * t) * hold(t, 0.44, 0.52, 0.72, 0.84) * e;
      const out = mix(0.5, 1, hold(t, 0.06, 0.28, 0.82, 0.98) * e);
      return pose('operator', {
        yaw: 22, leanX: 3 * out + 2.5 * nod, brow: 0.3 * out, browTilt: 4, lookX: 0.35 * (1 - out) + 0.12, lookZ: 0.05, left: hip(-1),
        right: arm([3.5, -3.1 - 0.7 * out, 0.1 + 0.5 * out], 'grip', [-0.15, -0.35, 1], [-0.25, -1, 0.1], [1, 0.4, -0.5], 1.2),
        props: [body('photo-1', placed([3.35, -3.75 - 0.7 * out, 1.6 + 0.5 * out], [-6 - 3 * nod, 0, 8], 1.2))],
      });
    },
  },
  /** Something needs help. He looks again, slower: brow down, a hand on the matte box, one reel back. */
  'operator-worry': {
    who: 'operator', take: 4.2, rest: 0,
    play: (t, e) => {
      const back = ease((t - 0.18) * 2.4) * e;
      const look = hold(t, 0.3, 0.46, 0.7, 0.9) * e;
      return pose('operator', {
        yaw: 26 - 5 * look, leanX: 4 + 2 * look, tilt: -4 - 1.5 * look, brow: -0.2 - 0.08 * look, browTilt: -7, lookX: 0.1 - 0.25 * look, lookZ: -0.3, reel: -360 * back, bob: -0.06,
        left: hip(-1), right: arm([3.45, -2.9, 1.35], 'grip', [-0.8, 0.1, 0.5], [-0.4, 0.8, 0], [1, 0.3, -0.4], 1.2),
      });
    },
  },
  /** Looking for an answer: the reels turn slowly forward while the lens hunts for focus. */
  'operator-think': {
    who: 'operator', take: 4.4, rest: 0,
    play: (t, e) => {
      const hunt = hold(t, 0.16, 0.3, 0.42, 0.52) * e - 0.7 * hold(t, 0.56, 0.66, 0.78, 0.9) * e;
      return pose('operator', {
        yaw: 26 - 4 * hunt, leanX: -4 * mix(0.6, 1, e), tilt: 5 * e, brow: 0.12 * e, browTilt: 4 * e, lookX: 0.3 - 0.3 * hunt, lookZ: 0.32 * mix(0.6, 1, e), pupil: 1 - 0.22 * hunt, reel: 360 * ease(t) * e,
        left: hip(-1), right: arm([2.3, -3.6, 0.95 + 0.07 * Math.max(0, S(2 * t)) * e], 'fist', [-0.5, -0.1, 1], [-0.6, 0.6, 0.1], [1, 0.3, -0.6], 1.2),
        props: dots(t, e, 2.7, 11.3),
      });
    },
  },
  /** The member is typing: he bends down to them and holds the lens on them, brow up. */
  'operator-listen': {
    who: 'operator', take: 4.6, rest: 0,
    play: (t, e) => {
      const yes = Math.max(0, S(2 * t)) * hold(t, 0.44, 0.54, 0.74, 0.84) * e;
      return pose('operator', {
        yaw: 18, leanX: 6 * mix(0.7, 1, e) + 3 * yes, tilt: -4 * mix(0.7, 1, e), brow: 0.16, browTilt: 3, lookX: 0, lookZ: -0.24, pupil: 1.08 + 0.05 * S(t) * e,
        left: hip(-1), right: arm([3.4, -2.7, 2.3], 'open', [-0.3, -0.1, 1], [-0.6, -0.8, 0], [1, 0.3, -0.5], 1.15),
      });
    },
  },
  /** He goes through their notes: the lens runs along each line. */
  'operator-review': {
    who: 'operator', take: 3.8, rest: 0,
    play: (t, e) => {
      const down = clamp(t / 0.86) * (1 - ease((t - 0.86) / 0.14));
      const across = reading(t, e);
      const pad = placed([-0.1, -3.85, 0.15 + 0.05 * S(t) * e], [-28, 0, 3], 1.02);
      return pose('operator', {
        yaw: 26 + 2 * across, leanX: 4 + 1.5 * down * e, brow: -0.06, browTilt: 2, lookX: 0.02 + 0.22 * across, lookZ: -0.34 - 0.12 * down * e, reel: 360 * ease(t) * e,
        left: arm([-2.1, -3.2, -0.2], 'grip', [0.3, -0.4, 1], [0.6, -0.9, 0], [-1, 0.3, -0.2], 1.2),
        right: arm([1.95, -3.2, -0.2], 'grip', [-0.3, -0.4, 1], [-0.6, -0.9, 0], [1, 0.3, -0.2], 1.2),
        props: [body('pad', pad), ...[0, 1, 2, 3].map((i) => body('bar', chain(pad, shift(-0.9, -0.3, 0.75 - i * 0.42), scale(i % 2 ? 1.35 : 1.75, 1, 1)), 1, i ? GREY : BLUE))],
      });
    },
  },
  /** Here is your answer: a calm hand held out to it. */
  'operator-present': {
    who: 'operator', take: 2.4, rest: 0,
    play: (t, e) => {
      const k = mix(0.6, 1, hold(t, 0.02, 0.32, 0.7, 0.98) * e);
      return pose('operator', {
        yaw: 24, leanX: 2 * k, tilt: -3 * k, brow: 0.1 * k, browTilt: 3 * k, lookX: 0.1 + 0.12 * k, lookZ: -0.2 * k,
        left: hip(-1), right: arm([mix(3.2, 4.15, k), -2.8, mix(-0.1, 0.75, k)], 'flat', [0.8, -0.5, 0.05], [-0.1, -0.2, 1], [0.8, 0.3, -1], 1.2),
      });
    },
  },
  /** He did not get it: palms open, lens a bit wide. */
  'operator-unsure': {
    who: 'operator', take: 2.3, rest: 0,
    play: (t, e) => {
      const k = mix(0.55, 1, hold(t, 0.04, 0.3, 0.64, 0.96) * e);
      return pose('operator', {
        yaw: 24, tilt: 6 * k, brow: 0.2 * k, browTilt: -3 * k, lookX: 0.05, lookZ: 0.04, pupil: 1 + 0.12 * k, bob: 0.08 * k,
        left: arm([mix(-3.3, -4.05, k), -2.2, mix(-0.3, 0.95, k)], 'flat', [-0.8, -0.5, 0.15], [0.1, -0.2, 1], [-0.8, 0.3, -1], 1.15),
        right: arm([mix(3.3, 4.05, k), -2.2, mix(-0.3, 0.95, k)], 'flat', [0.8, -0.5, 0.15], [-0.1, -0.2, 1], [0.8, 0.3, -1], 1.15),
      });
    },
  },
  'operator-ready': {
    who: 'operator', take: 2.8, rest: 0,
    play: (t, e) => pose('operator', { yaw: 34, bob: 0.05 * S(t) * e, lookX: 0.12 * S(t) * e, brow: 0.05 * S(t) * e, left: hip(-1), right: hip(1) }),
  },
  'operator-search': {
    who: 'operator', take: 3.4, rest: 0,
    play: (t, e) => {
      const k = S(t) * e;
      return pose('operator', {
        yaw: 30 + 8 * k, brow: 0.42, browTilt: 3, lookX: 0.35 * k, lookZ: 0.1, tilt: 2 * k, left: hip(-1),
        right: arm([1.95, -4.15, 0.35], 'grip', [-0.45, -0.2, 1], [-0.2, -1, 0.2], [1, 0.2, -0.5], 1.2),
        props: [body('finder', placed([-1.05, -4.5, 3], [0, 1.5 * k, -24], 1.12))],
      });
    },
  },
  'operator-notes': {
    who: 'operator', take: 3, rest: 0.95,
    play: (t, e) => {
      const k = S(3 * t) * e;
      const dy = 0.12 * S(t) * e;
      const pad = placed([-0.55, -3.75, 0.1], [-28, 0, 6], 1.02);
      const lines: Prop[] = [];
      for (let i = 0; i < 4; i++) {
        const wide = mix(1, clamp(t * 4.6 - i), e) * (i % 2 ? 1.35 : 1.75);
        if (wide > 0.06) lines.push(body('bar', chain(pad, shift(-0.9, -0.3, 0.75 - i * 0.42), scale(wide, 1, 1)), 1, i ? GREY : BLUE));
      }
      return pose('operator', {
        yaw: 32, leanX: 3, brow: -0.02, browTilt: 2, lookX: -0.1 + 0.12 * S(t) * e, lookZ: -0.42,
        left: arm([-2.2, -3.1, -0.25], 'grip', [0.3, -0.4, 1], [0.6, -0.9, 0], [-1, 0.3, -0.2], 1.2),
        right: arm([2.35 + 0.16 * k, -4.1, -0.05 + dy], 'grip', [-0.75, -0.1, 0.35], [-0.4, 0.6, -0.6], [1, 0.3, -0.3], 1.2),
        props: [body('pad', pad), ...lines, body('pencil', placed([1 + 0.16 * k, -4.35, 0.05 + dy], [20, 52, 0]))],
      });
    },
  },
  'operator-slate': {
    who: 'operator', take: 2.4, rest: 0.1,
    play: (t, e) => {
      const open = mix(34, t < 0.75 ? 34 * (1 - ease((t - 0.42) * 9)) : 34 * ease((t - 0.75) * 4.5), e);
      const hit = bump(t, 0.56, 0.11) * e;
      return pose('operator', {
        yaw: 32, brow: 0.05 - 0.12 * hit, lookX: 0.35, lookZ: -0.1, bob: -0.08 * hit, squash: 1 - 0.02 * hit, left: hip(-1),
        right: arm([4.35, -2.6, 0], 'grip', [-0.1, -0.35, 1], [-0.2, -1, 0.1], [1, 0.4, -0.6], 1.2),
        props: slate(placed([4.7, -3.35, 1.75], [0, 4, 12], 1.12), open),
      });
    },
  },
  'operator-photos': {
    who: 'operator', take: 3.6, rest: 0.3,
    play: (t, e) => {
      const u = mix(0, ease((t - 0.12) * 3.2) * (1 - ease((t - 0.72) * 4)), e);
      const cards = [2, 1, 0].map((i) => body(`photo-${(i + 1) % 3}`, placed([3.15 + 0.42 * i, -3.55 + 0.16 * i, 1.15 + 0.1 * i], [0, -10 + 13 * i, 8], 1.02)));
      return pose('operator', {
        yaw: 32, brow: 0.3 * hold(t, 0.3, 0.45, 0.75, 0.95) * e, browTilt: 2, lookX: 0.25, lookZ: -0.35,
        right: arm([3.5, -3, -0.3], 'grip', [-0.2, -0.35, 1], [-0.3, -1, 0.1], [1, 0.4, -0.4], 1.2),
        left: arm([-1.9, -3.2, -0.75], 'grip', [0.5, -0.35, 0.8], [0.5, -0.9, 0], [-1, 0.3, -0.3], 1.2),
        props: [...cards, body('photo-0', placed([-0.75 + 3.1 * (1 - u), -3.95, 0.55 + 0.9 * Math.sin(Math.PI * u)], [0, -6 * u - 10 * (1 - u), 4], 1.08))],
      });
    },
  },
  'operator-404': {
    who: 'operator', take: 3, rest: 0.2,
    play: (t, e) => {
      const k = S(t) * e;
      return pose('operator', {
        yaw: 31, tilt: -3 + k, brow: 0.42, browTilt: 9, lookX: 0.4, lookZ: -0.1 + 0.1 * k, pupil: 0.8,
        right: arm([4.25, -2.6, 2.1], 'grip', [-0.1, -0.35, 0.9], [-0.2, -1, 0.1], [1, 0.4, -0.8], 1.2),
        left: arm([-3.7, -1.6, 1.15 + 0.1 * k], 'open', [-0.75, -0.4, 0.7], [0.3, -0.6, 0.8], [-0.6, 0.4, -1], 1.2),
        props: slate(placed([4.6, -3.35, 1.35], [0, 180 + 7 * k, 10], 1.1), 16 + 8 * S(t, 0.2) * e),
      });
    },
  },
  'operator-badge': {
    who: 'operator', take: 1.9, rest: 0, takes: 2,
    play: (t, e) => {
      const j = Math.abs(Math.sin(TAU * t)) * e;
      return pose('operator', {
        yaw: 34, bob: j, squash: 1 + 0.04 * j - 0.05 * (1 - j) ** 4 * e, brow: 0.45 * mix(0.4, 1, e), browTilt: 5, lookX: 0.1, lookZ: 0.15, reel: 360 * ease(t) * e,
        feet: [-1.55, 0.1, j * 0.75, -18, 1.55, 0.1, j * 0.75, 18],
        right: mixArms(hip(1), arm([4.6, -1.3, 3.4 + 0.3 * j], 'fist', [0.15, -0.1, 1], [-0.2, -1, 0], [1, 0.1, -0.5], 1.2), e),
        left: mixArms(hip(-1), arm([-4.4, -1.2, 3.2 + 0.3 * j], 'fist', [-0.15, -0.1, 1], [0.2, -1, 0], [-1, 0.1, -0.5], 1.2), e),
        props: confetti(t, e, 0, 15.4, 7, 42, 7, -2.4, 15.4),
      });
    },
  },

  /* --------------------------------------------------------- both of them */
  'crew-operator': {
    who: 'operator', take: 2.2, rest: 0,
    play: (t, e) => {
      const u = hold(t, 0.1, 0.34, 0.52, 0.8) * e;
      return pose('operator', { yaw: 34, brow: 0.3 * u, browTilt: 4, lookX: 0.45, lookZ: 0.05, right: mixArms(arm([4.2, -1.5, 0.1], 'open', [0, -0.1, 1], [1, -0.2, 0], [1, 0.2, -0.6], 1.2), meet('operator', 34, -5.3, 0.2, -0.62, u), u) });
    },
  },
  'crew-byte': {
    who: 'byte', take: 2.2, rest: 0,
    play: (t, e) => {
      const u = hold(t, 0.1, 0.34, 0.52, 0.8) * e;
      return pose('byte', { yaw: -16, nod: -2, turn: -12, roll: 5, lookX: -0.4, lookZ: 0.1, eyes: EYES.happy, props: sparks(t, e), left: mixArms(arm([-2.6, -1.2, 0.9], 'open', [0, -0.1, 1], [-1, -0.2, 0], [-1, 0.2, -0.6], 1.3), meet('byte', -16, 5.4, 0, 0.62, u), u) });
    },
  },
  'pair-operator': {
    who: 'operator', take: 2.6, rest: 0,
    play: (t, e) => pose('operator', { yaw: 30, bob: 0.05 * S(t) * e, brow: 0.12, browTilt: 2, lookX: 0.35, lookZ: 0.05, left: hip(-1) }),
  },
  'pair-byte': {
    who: 'byte', take: 2.6, rest: 0.25,
    play: (t, e) => pose('byte', {
      yaw: -14, turn: -6, roll: 4 + 2 * S(t) * e, eyes: EYES.happy, lookX: -0.2, bob: 0.05 * S(t, 0.2) * e,
      right: mixArms(arm([3.5, -1.7, 2.2], 'open', [0.35, -0.3, 1], [-0.1, -1, 0.1], [1, 0.2, -0.8], 1.28), arm([4.75, -1.7, 4.4], 'open', [0.12 + 0.3 * S(2 * t) * e, -0.05, 1], [0, -1, 0], [1, 0.2, -0.6], 1.3), e),
    }),
  },

  /** One does something, the other watches it and is glad to be there. */
  'watch-operator': {
    who: 'operator', take: 2.6, rest: 0,
    play: (t, e) => {
      const up = hold(t, 0.32, 0.46, 0.6, 0.76) * e;
      return pose('operator', { yaw: 34, tilt: 4 * up, leanX: -4 * up, brow: 0.14 + 0.34 * up, browTilt: 3, lookX: 0.55, lookZ: 0.05 + 0.5 * up, bob: 0.12 * bump(t, 0.82, 0.1) * e, left: hip(-1), right: hip(1) });
    },
  },
  'watch-byte': {
    who: 'byte', take: 2.6, rest: 0,
    play: (t, e) => {
      const glad = hold(t, 0.42, 0.56, 0.82, 0.96) * e;
      const clap = Math.max(0, S(4 * t)) * glad;
      return pose('byte', {
        yaw: -18, turn: -14, nod: 3 * clap, roll: 6 + 3 * S(t) * e, lookX: -0.45, lookZ: 0.12, eyes: glad > 0.4 ? EYES.happy : EYES.ready, bob: 0.14 * clap,
        left: arm([-0.95 - 0.55 * clap, -2.6, 1.6 + 0.5 * glad], 'mitt', [0.75, -0.3, 0.3], [0.2, 0.9, 0], [-1, 0.3, -0.3], 1.25),
        right: arm([0.95 + 0.55 * clap, -2.6, 1.6 + 0.5 * glad], 'mitt', [-0.75, -0.3, 0.3], [-0.2, 0.9, 0], [1, 0.3, -0.3], 1.25),
      });
    },
  },

  /* -------------------------------------------- small things they do when nobody asked */
  /** Byte tosses the cube, it flips, he catches it. */
  'byte-toss': {
    who: 'byte', take: 2.6, rest: 0,
    play: (t) => {
      const air = clamp((t - 0.34) / 0.36);
      const wind = bump(t, 0.3, 0.12);
      const caught = bump(t, 0.76, 0.09);
      const dip = 0.35 * wind + 0.3 * caught;
      return pose('byte', {
        yaw: 20, nod: 3 - 10 * Math.sin(Math.PI * air), turn: 9, lookX: 0.35, lookZ: 0.5 * Math.sin(Math.PI * air) - 0.1, eyes: t > 0.78 ? EYES.happy : air > 0 && air < 1 ? EYES.wow : EYES.ready,
        bob: -0.12 * (wind + caught), squash: 1 - 0.02 * (wind + caught),
        right: arm([3.2, -1.7, 1.7 - dip + 0.25 * bump(t, 0.37, 0.06)], 'flat', [0.6, -0.7, 0.2], [-0.1, -0.1, 1], [0.6, 0.2, -1], 1.4),
        props: [body('cube', placed([3.9, -2.5, 3.0 - dip + 4.6 * air * (1 - air) * 1.15], [360 * ease(air), 0, 40 + 180 * ease(air)], 0.92), ease(t * 9) * (1 - ease((t - 0.9) * 10)))],
      });
    },
  },
  /** He leans in to see who is there. */
  'byte-peek': {
    who: 'byte', take: 2.8, rest: 0,
    play: (t) => {
      const u = hold(t, 0.04, 0.24, 0.72, 0.94);
      const look = hold(t, 0.4, 0.46, 0.6, 0.66);
      return pose('byte', {
        yaw: mix(22, 6, u), leanX: 13 * u, nod: 4 * u, turn: mix(4, -4, u) + 12 * look, roll: -6 + 14 * hold(t, 0.28, 0.4, 0.58, 0.72), eyes: u > 0.5 ? (t > 0.62 ? EYES.happy : EYES.wow) : EYES.ready, lookX: 0.3 * look, bob: -0.15 * u,
        left: arm([-2.3, -0.7 - 0.6 * u, 0.6 + 0.4 * u], 'mitt', [0.05, -0.2, -1], [1, -0.25, 0], [-1, 0.35, 0.2], 1.3),
        right: arm([2.3, -0.7 - 0.6 * u, 0.6 + 0.4 * u], 'mitt', [-0.05, -0.2, -1], [-1, -0.25, 0], [1, 0.35, 0.2], 1.3),
      });
    },
  },
  /** One quick turn on the spot. */
  'byte-spin': {
    who: 'byte', take: 1.7, rest: 0,
    play: (t) => {
      const u = clamp((t - 0.2) / 0.5);
      const crouch = bump(t, 0.16, 0.13) + bump(t, 0.76, 0.1);
      const air = Math.sin(Math.PI * u);
      return pose('byte', {
        yaw: 22 + 360 * ease(u), bob: 0.8 * air - 0.35 * crouch, squash: 1 + 0.04 * air - 0.05 * crouch, turn: 4, eyes: EYES.happy, roll: -6 * (1 - air),
        feet: [-1.17, 0, 0.62 * air, -4, 1.17, 0, 0.62 * air, 4],
        left: arm([-2.35 - 0.8 * air, -0.35, 0.35 + 1.5 * air], 'mitt', [-0.4 * air, -0.1, -1 + 0.8 * air], [1, -0.25, 0], [-1, 0.35, 0.2], 1.3),
        right: arm([2.35 + 0.8 * air, -0.35, 0.35 + 1.5 * air], 'mitt', [0.4 * air, -0.1, -1 + 0.8 * air], [-1, -0.25, 0], [1, 0.35, 0.2], 1.3),
      });
    },
  },
  /** Nothing to do yet: his eyes get heavy, his head sinks, and he wakes with a start. */
  'byte-doze': {
    who: 'byte', take: 6.4, rest: 0,
    play: (t) => {
      const nod = hold(t, 0.06, 0.4, 0.6, 0.64);
      const wake = hold(t, 0.6, 0.64, 0.72, 0.84);
      const again = bump(t, 0.24, 0.08);
      return pose('byte', {
        yaw: 22, nod: 17 * nod - 5 * again - 6 * wake, roll: -5 + 9 * nod - 4 * wake, turn: 4 + 14 * S(2 * (t - 0.66)) * wake, blink: clamp(1.15 * nod - 0.75 * again), bob: -0.1 * nod + 0.14 * wake, squash: 1 - 0.02 * nod + 0.02 * wake,
        eyes: t > 0.6 && t < 0.78 ? EYES.wow : t >= 0.78 && t < 0.94 ? EYES.happy : EYES.ready, leanX: 4 * nod,
      });
    },
  },
  /** A long stretch, then a happy shake. */
  'byte-stretch': {
    who: 'byte', take: 3, rest: 0,
    play: (t) => {
      const u = hold(t, 0.05, 0.35, 0.6, 0.78);
      const shake = S(5 * t) * hold(t, 0.76, 0.8, 0.88, 0.96);
      return pose('byte', {
        yaw: 18, nod: -9 * u, roll: -5 + 5 * u + 4 * shake, turn: 4 + 6 * shake, eyes: u > 0.35 ? EYES.focus : t > 0.7 ? EYES.happy : EYES.ready, squash: 1 + 0.045 * u, bob: 0.16 * u,
        left: mixArms(arm([-2.35, -0.35, 0.35], 'mitt', [-0.05, -0.1, -1], [1, -0.25, 0], [-1, 0.35, 0.2], 1.3), arm([-3.9, -0.3, 4.5], 'fist', [-0.2, 0, 1], [0.2, -1, 0], [-1, 0.1, -0.5], 1.15), u),
        right: mixArms(arm([2.35, -0.35, 0.35], 'mitt', [0.05, -0.1, -1], [-1, -0.25, 0], [1, 0.35, 0.2], 1.3), arm([3.9, -0.3, 4.6], 'fist', [0.2, 0, 1], [-0.2, -1, 0], [1, 0.1, -0.5], 1.15), u),
      });
    },
  },
  /** The reels race, slow down and stop. */
  'operator-rewind': {
    who: 'operator', take: 3, rest: 0,
    play: (t) => {
      const u = hold(t, 0.05, 0.2, 0.62, 0.85);
      return pose('operator', {
        yaw: 34, reel: -720 * ease(t * 1.12), brow: 0.4 * u, browTilt: 4 * u, lookX: -0.25 * u, lookZ: 0.5 * u, tilt: -2.5 * u, bob: 0.03 * S(8 * t) * u, left: hip(-1), right: hip(1),
      });
    },
  },
  /** Pulls focus on you: closer, sharper, done. */
  'operator-focus': {
    who: 'operator', take: 3, rest: 0,
    play: (t) => {
      const u = hold(t, 0.06, 0.26, 0.72, 0.92);
      const pull = hold(t, 0.3, 0.38, 0.48, 0.54) - 0.6 * hold(t, 0.52, 0.58, 0.68, 0.76);
      return pose('operator', {
        yaw: mix(34, 10, u), leanX: 9 * u, brow: -0.28 * u, browTilt: 2 * u, pupil: 1 + 0.35 * pull, lookZ: 0.05 * u, tilt: 3 * u, left: hip(-1),
        right: mixArms(hip(1), arm([3.45, -2.9, 1.35], 'grip', [-0.8, 0.1, 0.5], [-0.4, 0.8, 0], [1, 0.3, -0.4], 1.2), u),
      });
    },
  },
  /** Keeps his glass clean while he waits: a few slow circles, then a look through it. */
  'operator-polish': {
    who: 'operator', take: 4.4, rest: 0,
    play: (t) => {
      const u = hold(t, 0.05, 0.2, 0.66, 0.82);
      const rub = u * hold(t, 0.18, 0.24, 0.6, 0.66);
      const check = hold(t, 0.72, 0.8, 0.88, 0.97);
      return pose('operator', {
        yaw: mix(34, 24, u), brow: -0.1 * u + 0.3 * check, browTilt: 3 * u, lid: 0.55 * rub, lookX: 0.1 * u, tilt: 2 * S(3 * t) * rub + 3 * check, pupil: 1 + 0.2 * check, left: hip(-1),
        right: mixArms(hip(1), arm([1.5 + 0.7 * S(3 * t) * rub, -4.35, 2.8 + 0.6 * S(3 * t, 0.25) * rub], 'flat', [-0.9, 0.1, 0.4], [0, 1, 0], [1, 0.2, -0.4], 1.15), u),
      });
    },
  },
  /** Heels up, heels down, twice. */
  'operator-bounce': {
    who: 'operator', take: 2.6, rest: 0,
    play: (t) => {
      const k = (hold(t, 0.12, 0.24, 0.32, 0.42) + hold(t, 0.48, 0.6, 0.68, 0.8)) * 0.42;
      return pose('operator', { yaw: 34, bob: k, brow: 0.25 * k, lookX: 0.3 * S(t), feet: [-1.55, 0.1, k * 0.35, -16, 1.55, 0.1, k * 0.35, 16], left: hip(-1), right: hip(1), tilt: 2 * S(t) });
    },
  },
  /* ------------------------------------------- what they do when you ask, and now and then by themselves */
  /** Byte's two-step. The hips lead, the head comes after, and he can't help smiling. */
  'byte-dance': {
    who: 'byte', take: 3.7, rest: 0,
    play: (t) => {
      const u = hold(t, 0.06, 0.16, 0.8, 0.94);
      const beat = (at: number) => S(2.5 * (at - 0.1)) * hold(at, 0.06, 0.16, 0.8, 0.94);
      const [hip2, late] = [beat(t), beat(t - 0.035)];
      const step = Math.abs(hip2);
      return pose('byte', {
        yaw: 20 - 5 * hip2, shiftX: 0.42 * hip2, leanY: -5 * hip2, tilt: 5 * hip2, turn: 4 + 9 * late, roll: -5 - 11 * late, nod: 5 * Math.max(0, S(5 * (t - 0.12))) * u,
        bob: -0.28 * bump(t, 0.07, 0.06) + 0.2 * step - 0.12 * u, squash: 1 - 0.03 * u * (1 - step), eyes: t > 0.1 && t < 0.95 ? EYES.happy : EYES.ready, lookX: 0.2 * late,
        feet: [-1.17 + 0.2 * hip2, 0, 0.42 * Math.max(0, hip2), -4 - 10 * u, 1.17 + 0.2 * hip2, 0, 0.42 * Math.max(0, -hip2), 4 + 10 * u],
        left: mixArms(down(-1), arm([-2.75, -1.55, 1.55 + 0.85 * late], 'fist', [0.25, -0.75, 0.5], [0.8, 0, -0.3], [-1, 0.4, -0.5], 1.2), u),
        right: mixArms(down(1), arm([2.75, -1.55, 1.55 - 0.85 * late], 'fist', [-0.25, -0.75, 0.5], [-0.8, 0, -0.3], [1, 0.4, -0.5], 1.2), u),
      });
    },
  },
  /** He turns to the side, slides backward as if the floor moved, checks that you saw it, and hops home. */
  'byte-glide': {
    who: 'byte', take: 4, rest: 0,
    play: (t) => {
      const side = hold(t, 0.03, 0.14, 0.56, 0.66);
      const gone = ease((t - 0.16) / 0.36) * (1 - ease((t - 0.68) / 0.16));
      const hop = Math.sin(Math.PI * clamp((t - 0.68) / 0.16));
      const walk = S(2.5 * (t - 0.16)) * hold(t, 0.14, 0.2, 0.46, 0.54);
      const saw = hold(t, 0.5, 0.56, 0.62, 0.7);
      const land = bump(t, 0.86, 0.05);
      const back = 1.75 * gone;
      return pose('byte', {
        yaw: mix(22, -52, side), shiftY: back, leanX: 7 * side * (1 - saw), nod: -4 * side + 6 * saw, turn: 4 + 34 * saw, roll: -5 + 9 * saw, lookX: 0.35 * saw, eyes: saw > 0.4 || t > 0.66 && t < 0.95 ? EYES.happy : side > 0.5 ? EYES.focus : EYES.ready,
        bob: -0.12 * side + 0.75 * hop - 0.22 * land - 0.15 * bump(t, 0.66, 0.05), squash: 1 + 0.03 * hop - 0.04 * land,
        feet: [-1.17 + 0.25 * side, back + 0.55 * walk, 0.24 * Math.max(0, walk) + 0.6 * hop, -4, 1.17 - 0.25 * side, back - 0.55 * walk, 0.24 * Math.max(0, -walk) + 0.6 * hop, 4],
        left: mixArms(down(-1), arm([-2.3, -1.1 + 0.6 * walk, 0.75], 'mitt', [0, -0.5, -0.8], [1, -0.2, 0], [-1, 0.4, 0], 1.25), side),
        right: mixArms(down(1), arm([2.3, -1.1 - 0.6 * walk, 0.75], 'mitt', [0, -0.5, -0.8], [-1, -0.2, 0], [1, 0.4, 0], 1.25), side),
      });
    },
  },
  /** A bow that is a bit too quick, so the head bobs on after it. */
  'byte-bow': {
    who: 'byte', take: 2.7, rest: 0,
    play: (t) => {
      const u = hold(t, 0.12, 0.32, 0.5, 0.7);
      const wind = bump(t, 0.09, 0.08);
      const after = S(3 * (t - 0.68)) * hold(t, 0.68, 0.73, 0.76, 0.9);
      return pose('byte', {
        yaw: mix(22, 8, u), leanX: 25 * u - 6 * wind, nod: 15 * u - 7 * wind + 5 * after, roll: -5 + 5 * u, turn: 4 - 4 * u, bob: 0.1 * wind - 0.12 * u, eyes: t > 0.24 && t < 0.92 ? EYES.happy : EYES.ready,
        left: mixArms(down(-1), arm([-2.85, 0.5, 1.15], 'open', [-0.5, 0.5, 0.3], [0.2, -0.6, 0.6], [-1, 0.4, -0.2], 1.2), u),
        right: mixArms(down(1), arm([0.4, -2.1, 0.6], 'mitt', [-0.9, -0.1, 0.1], [0, 1, 0.1], [1, 0.1, -0.7], 1.22), u),
      });
    },
  },
  /** Someone was kind to him: a hop, hands to his cheeks, and he does not know where to look. */
  'byte-glad': {
    who: 'byte', take: 3, rest: 0,
    play: (t) => {
      const hop = Math.sin(Math.PI * clamp((t - 0.1) / 0.16));
      const shy = hold(t, 0.28, 0.42, 0.74, 0.92);
      const wag = S(3 * (t - 0.36)) * shy;
      return pose('byte', {
        yaw: 20 - 6 * shy, bob: 0.55 * hop - 0.2 * bump(t, 0.07, 0.06) - 0.16 * bump(t, 0.29, 0.05), squash: 1 + 0.03 * hop - 0.03 * bump(t, 0.29, 0.05), eyes: t > 0.1 && t < 0.94 ? EYES.happy : EYES.ready,
        nod: -6 * hop + 6 * shy, turn: 4 - 10 * shy + 3 * wag, roll: -5 + 13 * shy, leanY: 1.6 * wag, shiftX: 0.14 * wag, feet: [-1.17, 0, 0.45 * hop, -4 + 9 * shy, 1.17, 0, 0.45 * hop, 4 - 9 * shy],
        left: mixArms(down(-1), arm([-1.75, -2.35, 2.75 + 0.3 * hop + 0.12 * wag], 'mitt', [0.3, -0.1, 1], [0.7, 0.6, 0], [-1, 0.2, -0.6], 1.2), Math.max(shy, hop)),
        right: mixArms(down(1), arm([1.75, -2.35, 2.75 + 0.3 * hop - 0.12 * wag], 'mitt', [-0.3, -0.1, 1], [-0.7, 0.6, 0], [1, 0.2, -0.6], 1.2), Math.max(shy, hop)),
      });
    },
  },
  /** The Operator takes a bow. He is in no hurry: the lids close on the way down and the brow is up last. */
  'operator-bow': {
    who: 'operator', take: 4.6, rest: 0,
    play: (t) => {
      const u = hold(t, 0.13, 0.36, 0.54, 0.76);
      const wind = bump(t, 0.1, 0.08);
      const up = hold(t, 0.72, 0.82, 0.88, 0.98);
      return pose('operator', {
        yaw: mix(34, 20, u), leanX: 21 * u - 5 * wind, tilt: -3 * u, bob: -0.12 * u, lid: 1.1 * hold(t, 0.2, 0.36, 0.52, 0.66), brow: 0.14 * wind - 0.2 * u + 0.32 * up, browTilt: 4 * up, lookZ: -0.1 * u, reel: 360 * ease((t - 0.1) / 0.75),
        feet: [-1.55, 0.1, 0, -16, 1.55, 0.1 + 0.7 * u, 0, 16 + 8 * u],
        left: mixArms(hip(-1), arm([-4.2, -0.6, 0.9], 'open', [-0.7, 0.1, 0.35], [0.3, -0.5, 0.8], [-0.8, 0.5, -0.6], 1.2), u),
        right: mixArms(hip(1), arm([0.7, -3.55, -0.35], 'flat', [-0.95, -0.1, 0], [0, 0.6, 0.6], [1, -0.1, -0.7], 1.2), u),
      });
    },
  },
  /** He makes a frame with his hands, moves in until it is right, and takes the shot with a blink. */
  'operator-frame': {
    who: 'operator', take: 5, rest: 0,
    play: (t) => {
      const u = hold(t, 0.06, 0.22, 0.74, 0.92);
      const near = hold(t, 0.28, 0.5, 0.7, 0.86);
      const hunt = S(1.5 * (t - 0.26)) * hold(t, 0.26, 0.32, 0.46, 0.54);
      const shot = bump(t, 0.6, 0.035);
      const yes = hold(t, 0.66, 0.72, 0.78, 0.9);
      return pose('operator', {
        yaw: mix(34, 10 + 7 * hunt, u), leanX: 5 * near - 4 * yes, tilt: 5 * hunt, shiftY: -0.35 * near, blink: shot, brow: 0.12 * u - 0.12 * near + 0.34 * yes, browTilt: 4 * yes, pupil: 1 - 0.2 * near + 0.24 * yes, lookX: 0.12 * hunt, bob: -0.08 * near + 0.08 * yes,
        left: mixArms(hip(-1), arm([-2.95 - 0.12 * near, -3.5, 0.95 + 0.5 * hunt], 'open', [0.05, -0.1, 1], [0.5, 0.85, 0], [-1, 0.1, -0.5], 1.2), u),
        right: mixArms(hip(1), arm([3.35 + 0.12 * near, -3.3, 4.5 - 0.5 * hunt], 'open', [-1, -0.1, 0.1], [-0.1, 0.9, 0.2], [1, 0.1, 0.2], 1.2), u),
      });
    },
  },
  /** His hello: a flat hand to the brow, then an open one to you. */
  'operator-salute': {
    who: 'operator', take: 3, rest: 0,
    play: (t) => {
      const u = hold(t, 0.08, 0.3, 0.68, 0.9);
      const flick = hold(t, 0.44, 0.52, 0.66, 0.84);
      const touch = arm([3.0, -2.85, 4.2], 'flat', [-0.75, -0.1, 0.65], [-0.3, 0.2, -0.9], [1, 0.1, -0.5], 1.2);
      const away = arm([4.5, -2.5, 4.9], 'open', [0.35, -0.2, 0.95], [-0.2, -0.95, 0], [1, 0.1, -0.5], 1.2);
      return pose('operator', {
        yaw: mix(34, 26, u), tilt: -4 * u + 7 * flick, leanX: 2 * bump(t, 0.4, 0.08) - 3 * flick, brow: 0.1 * u + 0.28 * flick, browTilt: 4 * flick, lookX: 0.14 * u, lookZ: 0.05 * u, pupil: 1 + 0.08 * flick, left: hip(-1),
        right: mixArms(hip(1), mixArms(touch, away, flick), u),
      });
    },
  },
  /** A kind word: he stands a bit taller and the reels run on their own. */
  'operator-glad': {
    who: 'operator', take: 3.6, rest: 0,
    play: (t) => {
      const u = hold(t, 0.12, 0.34, 0.68, 0.92);
      const yes = Math.max(0, S(2 * (t - 0.4))) * hold(t, 0.4, 0.46, 0.62, 0.72);
      return pose('operator', {
        yaw: mix(34, 28, u), leanX: -5 * u + 6 * yes, tilt: 5 * hold(t, 0.3, 0.48, 0.7, 0.92), bob: 0.2 * u - 0.1 * bump(t, 0.08, 0.07), squash: 1 + 0.015 * u, brow: 0.4 * u, browTilt: 5 * u, lid: 0.35 * hold(t, 0.42, 0.52, 0.62, 0.74), pupil: 1 + 0.12 * u, reel: 720 * ease((t - 0.14) / 0.66), left: hip(-1),
        right: mixArms(hip(1), arm([0.95, -3.45, -0.15], 'flat', [-0.9, -0.05, 0.25], [0, 1, 0], [1, 0, -0.7], 1.2), hold(t, 0.22, 0.4, 0.64, 0.84)),
      });
    },
  },
  /** Their dance. They step together, he lets Byte have the spin, the reels answer, and both end with open arms. */
  'dance-operator': {
    who: 'operator', take: 6, rest: 0,
    play: (t) => {
      const u = hold(t, 0.05, 0.13, 0.84, 0.97);
      // He is always a touch behind the beat. That is his style.
      const step = S(4.17 * (t - 0.095)) * hold(t, 0.07, 0.13, 0.33, 0.39);
      const late = S(4.17 * (t - 0.115)) * hold(t, 0.09, 0.15, 0.35, 0.41);
      const watch = hold(t, 0.36, 0.44, 0.54, 0.62);
      const mine = hold(t, 0.56, 0.62, 0.7, 0.77);
      const end = hold(t, 0.76, 0.83, 0.88, 0.97);
      return pose('operator', {
        yaw: 32 - 3 * step - 6 * end, shiftX: 0.3 * step, leanY: -3 * step, tilt: 3.5 * late + 3 * watch - 4 * end, bob: 0.1 * Math.abs(step) - 0.07 * u + 0.3 * mine + 0.12 * end, brow: 0.1 * u + 0.3 * watch + 0.12 * mine + 0.3 * end, browTilt: 3 * u, lookX: 0.4 * watch + 0.2 * end + 0.12 * late, lookZ: 0.1 * watch,
        reel: 90 * ease((t - 0.1) / 0.28) + 630 * ease((t - 0.54) / 0.24), feet: [-1.55, 0.1, 0.24 * Math.max(0, step) + 0.2 * mine, -16, 1.55, 0.1, 0.24 * Math.max(0, -step) + 0.2 * mine, 16],
        left: mixArms(hip(-1), arm([-4.35, -1.5, 2.5], 'open', [-0.5, -0.25, 0.85], [0.3, -0.9, 0.2], [-1, 0.2, -0.6], 1.2), end),
        right: mixArms(mixArms(hip(1), arm([4.05, -2.5, 0.75], 'flat', [0.85, -0.4, 0.15], [-0.1, -0.2, 1], [0.8, 0.3, -1], 1.2), watch), arm([4.3, -1.7, 3.0], 'open', [0.45, -0.25, 0.9], [-0.3, -0.9, 0.2], [1, 0.2, -0.6], 1.2), end),
      });
    },
  },
  'dance-byte': {
    who: 'byte', take: 6, rest: 0,
    play: (t) => {
      const u = hold(t, 0.04, 0.12, 0.34, 0.42);
      const step = S(4.17 * (t - 0.08)) * hold(t, 0.05, 0.11, 0.32, 0.38);
      const late = S(4.17 * (t - 0.1)) * hold(t, 0.07, 0.13, 0.34, 0.4);
      const spin = clamp((t - 0.43) / 0.11);
      const air = Math.sin(Math.PI * spin);
      const land = bump(t, 0.565, 0.03) + 0.9 * bump(t, 0.415, 0.03);
      const clap = hold(t, 0.59, 0.64, 0.71, 0.77);
      const beat = Math.max(0, S(17 * (t - 0.6))) * clap;
      const end = hold(t, 0.77, 0.83, 0.89, 0.97);
      const arms = (s: number) => mixArms(mixArms(mixArms(down(s), arm([2.75 * s, -1.55, 1.5 - 0.75 * late * s], 'fist', [-0.25 * s, -0.75, 0.5], [-0.8 * s, 0, -0.3], [s, 0.4, -0.5], 1.2), u), arm([(0.95 + 0.5 * beat) * s, -2.75, 2.85], 'mitt', [-0.75 * s, -0.3, 0.35], [-0.2 * s, 0.9, 0], [s, 0.3, -0.3], 1.24), clap), arm([3.75 * s, -1.5, 3.7], 'open', [0.35 * s, -0.15, 0.95], [-0.2 * s, -1, 0], [s, 0.2, -0.6], 1.28), Math.max(end, 0.45 * air));
      return pose('byte', {
        yaw: -14 + 3 * step - 360 * ease(spin) + 8 * end, shiftX: 0.42 * step, leanY: -4.5 * step, tilt: 4 * step, turn: -6 + 9 * late - 9 * clap, roll: 4 - 9 * late + 5 * end, nod: 4 * beat - 6 * end, lookX: -0.2 - 0.25 * clap, lookZ: 0.1 * clap,
        eyes: t > 0.06 && t < 0.96 ? EYES.happy : EYES.ready, bob: 0.18 * Math.abs(step) - 0.08 * u + 0.75 * air - 0.28 * land + 0.08 * beat + 0.2 * end, squash: 1 + 0.03 * air - 0.045 * land + 0.015 * end,
        feet: [-1.17 + 0.18 * step, 0, 0.38 * Math.max(0, step) + 0.6 * air, -4 - 8 * u, 1.17 + 0.18 * step, 0, 0.38 * Math.max(0, -step) + 0.6 * air, 4 + 8 * u],
        left: arms(-1), right: arms(1),
      });
    },
  },
} satisfies Record<string, Move>;

export type MoveName = keyof typeof MOVES;

function mixArms(a: Pose['left'], b: Pose['left'], t: number): Pose['left'] {
  const v = (x: Vec, y: Vec): Vec => [mix(x[0], y[0], t), mix(x[1], y[1], t), mix(x[2], y[2], t)];
  return { hand: v(a.hand, b.hand), f: v(a.f, b.f), n: v(a.n, b.n), pole: v(a.pole, b.pole), size: mix(a.size, b.size, t), grip: t < 0.5 ? a.grip : b.grip };
}
