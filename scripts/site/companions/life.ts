import { clamp, dice, ease, mix, move as shift, TAU, type Vec } from './math';
import { MOVES, type Move, type MoveName } from './moves';
import { arm, EYES, mixArm, mixPose, type Arm, type Part, type Pose, type Who } from './pose';
import { draw, type Drawing } from './rig';
import { ASKED, ASKED_BOTH, BUSY, CHEER, GOES_ON, IN_TALK, SCENES, TALK, TOGETHER, TOGETHER_WAIT, type Mood } from './scenes';
import type { CompanionPose, Trick } from './cast';

/**
 * What makes them feel alive. A performance is laid over a body that is never quite still: it breathes,
 * blinks when it feels like it, looks around, moves its weight and notices you. Every wait is random, so
 * no two minutes look the same, and nothing here loops.
 */

/** Seconds, from and to. */
type Span = readonly [number, number];

export type Fidget = 'tilt' | 'around' | 'nod' | 'shrug' | 'tap' | 'sway' | 'brow' | 'reel' | 'squint' | 'focus' | 'smile';

/** Who they are. Byte is quick, curious and eager. The Operator is calm, sure of himself and takes his time. */
export const PERSONALITY: Record<Who, {
  breath: number; depth: number; blink: Span; twice: number; look: Span; rest: Span; shift: Span; fidget: Span; trick: Span;
  /** How fast the eyes and the head get where they are going, per second. */
  eyes: number; head: number;
  /** How much the pointer interests them, from 0 to 1. */
  curious: number;
  fidgets: readonly Fidget[]; tricks: readonly MoveName[];
  /** Only while there is nothing to do but wait. */
  waits: readonly MoveName[];
}> = {
  byte: {
    breath: 3.3, depth: 1, blink: [1.7, 6.2], twice: 0.2, look: [0.8, 2.8], rest: [5, 11], shift: [4, 9], fidget: [3.5, 8], trick: [20, 48],
    eyes: 17, head: 6.5, curious: 0.9, fidgets: ['tilt', 'around', 'nod', 'shrug', 'tap', 'smile', 'sway'], tricks: ['byte-toss', 'byte-peek', 'byte-spin', 'byte-stretch', 'byte-dance', 'byte-glide'], waits: ['byte-doze'],
  },
  operator: {
    breath: 4.7, depth: 0.8, blink: [2.8, 9], twice: 0.08, look: [1.5, 4.5], rest: [7, 15], shift: [6, 13], fidget: [5, 11], trick: [26, 60],
    eyes: 11, head: 3.6, curious: 0.6, fidgets: ['brow', 'reel', 'squint', 'around', 'focus', 'tap', 'sway'], tricks: ['operator-rewind', 'operator-focus', 'operator-bounce', 'operator-bow', 'operator-frame'], waits: ['operator-polish'],
  },
};

/** What they can notice. Places are measured from the character, in its own heights: x to the right, y up. */
export type World = {
  /** The pointer, when it moved a moment ago. */
  pointer?: { x: number; y: number } | null;
  /** Where the member is writing right now. Good listeners watch the words come in. */
  focus?: { x: number; y: number } | null;
  /** How fast the page goes by, in their heights per second. Down is positive. */
  scroll?: number;
  /** Someone pressed something, this far from them. */
  press?: { x: number; y: number } | null;
};

const FIDGET_SECONDS: Record<Fidget, number> = { tilt: 1.7, around: 3.2, nod: 0.9, shrug: 1.2, tap: 1.9, sway: 2.4, brow: 1.1, reel: 1.6, squint: 1.8, focus: 1.5, smile: 1.9 };
/** They already stand turned to the right, so they turn less that way and never show you their back. */
const open = (x: number) => (x > 0 ? x * 0.4 : x);
const arc = (u: number, k = 0.25) => ease(u / k) * (1 - ease((u - 1 + k) / k));

/** Ways to stand when their hands are free. Nobody holds one stance for a whole minute. */
const STANCES: Record<Who, readonly { left?: Arm; right?: Arm; yaw?: number }[]> = {
  byte: [
    {},
    // Hands together in front, waiting politely.
    { left: arm([-0.75, -2.35, 1.0], 'mitt', [0.75, -0.3, -0.35], [0.2, 0.9, 0], [-1, 0.3, -0.3], 1.25), right: arm([0.8, -2.3, 0.95], 'mitt', [-0.75, -0.35, -0.3], [-0.2, 0.9, 0], [1, 0.3, -0.3], 1.25), yaw: -5 },
    // One hand up near the chin, thinking.
    { right: arm([1.35, -2.75, 2.35], 'fist', [-0.45, -0.1, 1], [-0.6, 0.6, 0.1], [1, 0.1, -0.8], 1.2), yaw: -4 },
    // A hand on the hip.
    { left: arm([-2.25, -1.0, 1.0], 'fist', [0.7, -0.5, -0.25], [0, 0.2, -1], [-1, 0.5, 0.1], 1.2), yaw: 4 },
  ],
  operator: [
    {},
    { left: arm([-3, -1.5, 0.35], 'fist', [0.75, -0.5, -0.3], [0, 0.2, -1], [-1, 0.3, 0.1], 1.2), right: arm([3, -1.5, 0.35], 'fist', [-0.75, -0.5, -0.3], [0, 0.2, -1], [1, 0.3, 0.1], 1.2), yaw: -4 },
    // Arms loose.
    { left: arm([-3.7, -0.9, -0.7], 'fist', [0.25, -0.35, -1], [1, -0.2, 0.1], [-1, 0.4, 0.5], 1.2), right: arm([3.7, -0.9, -0.7], 'fist', [-0.25, -0.35, -1], [-1, -0.2, 0.1], [1, 0.4, 0.5], 1.2), yaw: 5 },
    // A hand on the matte box, the way camera people stand.
    { right: arm([3.45, -2.9, 1.35], 'grip', [-0.8, 0.1, 0.5], [-0.4, 0.8, 0], [1, 0.3, -0.4], 1.2), yaw: -6 },
  ],
};

/**
 * Follow-through. Heavy parts wind up, pass their mark a little and settle, each at its own pace.
 * `hz` is how quick it is, `calm` how soon it stops swinging. Hands and what they hold are left alone, so nothing slips out of a grip.
 */
const HEAVY: Record<Who, Partial<Record<Part, readonly [hz: number, calm: number]>>> = {
  byte: { turn: [2.6, 0.5], nod: [3, 0.45], roll: [2.3, 0.42], tilt: [2.4, 0.5], leanX: [2.6, 0.5], leanY: [2.2, 0.5], bob: [4.2, 0.5], squash: [4, 0.38] },
  operator: { tilt: [1.7, 0.55], leanX: [1.8, 0.55], leanY: [1.6, 0.55], bob: [3.2, 0.55], squash: [3.4, 0.5], brow: [3.4, 0.4], browTilt: [2.8, 0.4] },
};
class Weight {
  private at = new Map<Part, { y: number; v: number; x: number }>();
  constructor(private who: Who) {}
  /** Something is about to happen: they sink a little first. */
  windUp(hard = 1) {
    const kick = (key: Part, v: number) => { const c = this.at.get(key); if (c) c.v += v * hard; };
    kick('bob', this.who === 'byte' ? -2.6 : -1.5); kick('squash', this.who === 'byte' ? -0.55 : -0.25); kick('leanX', this.who === 'byte' ? 16 : 9);
  }
  settle(p: Pose, dt: number) {
    for (const [key, [hz, calm]] of Object.entries(HEAVY[this.who]) as [Part, readonly [number, number]][]) {
      const c = this.at.get(key);
      if (!c) { this.at.set(key, { y: p[key], v: 0, x: p[key] }); continue; }
      if (dt > 0) {
        const w = TAU * hz;
        const speed = (p[key] - c.x) / dt;
        c.x = p[key];
        // Small steps, so a slow phone moves the same way as a fast one.
        const n = Math.max(1, Math.ceil(dt * 120));
        for (let i = 0; i < n; i++) { c.v += (w * w * (c.x - c.y) + 2 * calm * w * (speed * 0.8 - c.v)) * (dt / n); c.y += c.v * (dt / n); }
      }
      p[key] = c.y;
    }
    return p;
  }
}

/** The part that belongs to one character: breath, blinks, eyes, weight and small habits. */
class Actor {
  private p;
  private breath: number;
  private drift: number[];
  private blinkIn: number;
  private blinkAt = 9;
  private again = false;
  private eye = { x: 0, z: 0 };
  private head = { x: 0, z: 0 };
  private want = { x: 0, z: 0 };
  private lookFor: number;
  private weight = 0;
  private lean = 0;
  private shiftIn: number;
  private fidgetIn: number;
  private fidget: { kind: Fidget; at: number; side: number } | null = null;
  private last: Fidget | null = null;
  private interest = 1;
  private jolt = 0;
  private sway = 0;
  private startle = 0;
  private stance = 0;
  private stood = 0;
  private settle = 1;
  readonly weigh: Weight;
  private gone = 0;
  /** Blinks so far. Only the checks read this. */
  blinks = 0;

  constructor(readonly who: Who, private roll: () => number, private partner: number) {
    this.p = PERSONALITY[who];
    this.weigh = new Weight(who);
    this.breath = roll();
    this.drift = [roll() * 9, roll() * 9, roll() * 9];
    this.blinkIn = this.pick([0.4, this.p.blink[0]]);
    this.lookFor = this.pick([0.6, 1.8]);
    this.shiftIn = this.pick(this.p.shift);
    this.fidgetIn = this.pick([this.p.fidget[0] * 0.6, this.p.fidget[1]]);
  }
  private pick([from, to]: Span) { return mix(from, to, this.roll()); }

  private lookSomewhere() {
    const r = this.roll();
    const side = this.roll() < 0.5 ? -1 : 1;
    // Mostly back to what they are doing. Sometimes at you, at each other, or at nothing much.
    if (r < 0.42) this.want = { x: 0, z: 0 };
    else if (this.partner && r < 0.62) this.want = { x: this.partner * 0.8, z: 0.05 };
    else if (r < 0.8) this.want = { x: side * mix(0.35, 0.75, this.roll()), z: mix(-0.2, 0.35, this.roll()) };
    else if (r < 0.93) this.want = { x: side * mix(0.75, 1, this.roll()), z: mix(-0.1, 0.3, this.roll()) };
    else this.want = { x: side * 0.35, z: 0.8 };
    this.lookFor = this.pick(this.p.look) * (this.want.x || this.want.z ? 0.7 : 1.25);
    // People often blink as they look away. So do they.
    if (Math.abs(this.want.x - this.eye.x) > 0.55 && this.roll() < 0.45) this.blinkIn = Math.min(this.blinkIn, 0.05);
  }

  /** The other one is doing something. Look over. */
  notice() { if (this.partner) { this.want = { x: this.partner * 0.95, z: 0.08 }; this.lookFor = this.pick([1.1, 2.4]); } }

  step(dt: number, world: World, quiet: number, waiting: boolean) {
    this.gone += dt;
    const { p } = this;
    this.breath += dt / (p.breath * (1 + 0.12 * Math.sin(this.drift[0] * 0.31)) * mix(0.72, 1, quiet));
    this.drift = this.drift.map((d, i) => d + dt * [0.53, 0.71, 0.37][i]);

    this.blinkAt += dt;
    this.blinkIn -= dt;
    if (this.blinkIn <= 0) {
      this.blinkAt = 0;
      this.blinks += 1;
      this.again = !this.again && this.roll() < p.twice;
      // Two uneven rolls: short waits are common, long ones happen.
      this.blinkIn = this.again ? 0.24 : mix(p.blink[0], p.blink[1], this.roll() * mix(0.4, 1, this.roll()));
    }

    // The pointer is interesting, until it is not.
    const near = world.pointer ? Math.hypot(world.pointer.x, world.pointer.y) : 99;
    const drawn = near < 4.5 && this.interest > 0.25 && quiet > 0.35;
    this.interest = clamp(this.interest + dt * (near < 4.5 ? -0.11 : 0.07));
    this.lookFor -= dt;
    if (world.press && Math.hypot(world.press.x, world.press.y) < 6) {
      this.want = { x: clamp(world.press.x / 1.6, -1, 1), z: clamp(world.press.y / 1.6, -0.9, 0.9) };
      this.lookFor = this.pick([0.9, 1.6]);
      this.startle = Math.max(this.startle, 0.5);
    } else if (world.focus) {
      this.want = { x: clamp(world.focus.x / 1.8, -1, 1) * 0.8, z: clamp(world.focus.y / 1.8, -0.9, 0.9) };
      this.lookFor = this.pick([0.3, 0.8]);
    } else if (drawn && world.pointer) {
      const pull = p.curious * ease(this.interest * 1.6) * (1 - ease((near - 2.6) / 1.9));
      if (pull > 0.12) {
        this.want = { x: clamp(world.pointer.x / 1.4, -1, 1) * pull, z: clamp(world.pointer.y / 1.4, -0.9, 0.9) * pull };
        this.lookFor = this.pick([0.25, 0.7]);
      }
    }
    if (this.lookFor <= 0) this.lookSomewhere();
    // The eyes go first. The head follows.
    const quick = 1 - Math.exp(-dt * p.eyes);
    const slow = 1 - Math.exp(-dt * p.head);
    this.eye.x += (this.want.x - this.eye.x) * quick;
    this.eye.z += (this.want.z - this.eye.z) * quick;
    this.head.x += (this.eye.x - this.head.x) * slow;
    this.head.z += (this.eye.z - this.head.z) * slow;

    this.shiftIn -= dt;
    if (this.shiftIn <= 0) { this.lean = this.lean ? 0 : (this.roll() * 2 - 1); this.shiftIn = this.pick(p.shift);
      // A new stance often comes with a new foot to stand on.
      if (this.settle >= 1 && this.roll() < 0.62) {
        this.stood = this.stance;
        this.stance = (this.stance + 1 + Math.floor(this.roll() * (STANCES[this.who].length - 1))) % STANCES[this.who].length;
        this.settle = 0;
      }
    }
    this.settle = Math.min(1, this.settle + dt / (this.who === 'byte' ? 0.8 : 1.2));
    this.weight += (this.lean - this.weight) * (1 - Math.exp(-dt * 2.1));

    // A page that rushes by tugs at them a little, like a bus that starts to move.
    const tug = clamp((world.scroll ?? 0) * 0.12, -1, 1);
    this.jolt += (-(this.sway - tug) * 60 - this.jolt * 9) * Math.min(dt, 0.04);
    this.sway += this.jolt * Math.min(dt, 0.04);
    this.startle *= Math.exp(-dt * 2.6);

    if (this.fidget) {
      this.fidget.at += dt;
      if (this.fidget.at > FIDGET_SECONDS[this.fidget.kind]) this.fidget = null;
    } else {
      this.fidgetIn -= dt * (waiting ? 1.5 : 1);
      if (this.fidgetIn <= 0 && quiet > 0.8) {
        // Never the same habit twice in a row.
        const choices = p.fidgets.filter((kind) => kind !== this.last);
        const kind = waiting && this.last !== 'tap' && this.roll() < 0.35 ? 'tap' : choices[Math.floor(this.roll() * choices.length)];
        this.fidget = { kind, at: 0, side: this.roll() < 0.5 ? -1 : 1 };
        this.last = kind;
        this.fidgetIn = this.pick(p.fidget);
      }
    }
  }

  /** Lays the life over a performance. `quiet` is 1 at rest and close to 0 in the middle of a big move. */
  live(base: Pose, quiet: number, free = false): Pose {
    const out: Pose = { ...base, feet: [...base.feet], left: { ...base.left, hand: [...base.left.hand] as Vec }, right: { ...base.right, hand: [...base.right.hand] as Vec } };
    const byte = this.who === 'byte';
    const { depth } = this.p;
    const q = mix(0.3, 1, quiet);
    if (free) {
      const [from, to, k] = [STANCES[this.who][this.stood], STANCES[this.who][this.stance], ease(this.settle)];
      for (const side of ['left', 'right'] as const) {
        const own = out[side];
        const now = mixArm(from[side] ?? own, to[side] ?? own, k);
        // Hands swing out a bit on the way, so they never pass through the body.
        if (from[side] !== to[side]) now.hand[0] += (side === 'left' ? -0.5 : 0.5) * Math.sin(Math.PI * k);
        out[side] = mixArm(own, now, ease(quiet * 1.4 - 0.4));
        out[side].hand = [...out[side].hand] as Vec;
      }
      out.yaw += mix(from.yaw ?? 0, to.yaw ?? 0, k) * q;
    }
    // In quicker than out, like a real breath.
    const phase = this.breath % 1;
    const air = phase < 0.42 ? ease(phase / 0.42) : 1 - ease((phase - 0.42) / 0.58);
    const [a, b, c] = this.drift.map((d) => Math.sin(d));
    out.squash += (0.018 * air - 0.006) * depth * q;
    out.bob += 0.05 * air * depth * q;
    for (const hand of [out.left.hand, out.right.hand]) hand[2] += 0.07 * Math.sin(TAU * (this.breath - 0.12)) * depth * q;
    out.shiftX += 0.32 * this.weight * q;
    out.leanY += (byte ? -2.3 : -1.8) * this.weight * q + 2.4 * clamp(this.sway, -1, 1) * 0.3;
    out.leanX += -3.5 * this.sway;
    out.tilt += 0.5 * a * q;

    const x = this.head.x * q;
    const z = this.head.z * q;
    if (byte) {
      out.yaw += 7 * open(x);
      out.turn += 19 * x + 1.2 * b;
      out.nod += -13 * z + 0.5 * c + 4 * this.sway - 3 * this.startle;
      out.roll += 1.6 * a + 4 * x + 3 * this.weight * q;
      out.lookX = clamp(out.lookX + 0.55 * this.eye.x * q, -0.85, 0.85);
      out.lookZ = clamp(out.lookZ + 0.34 * this.eye.z * q, -0.6, 0.6);
    } else {
      out.yaw += 15 * open(x);
      out.tilt += 4.5 * x + 1.2 * b * q;
      out.leanX += -5 * z;
      out.lookX = clamp(out.lookX + 0.95 * this.eye.x * q, -1, 1);
      out.lookZ = clamp(out.lookZ + 0.8 * this.eye.z * q, -0.8, 0.8);
      out.brow += 0.22 * Math.max(0, z) + 0.2 * this.startle + 0.02 * b;
      out.pupil *= 1 + 0.03 * c;
    }
    // Shut in a flash, open a bit slower.
    const shut = this.blinkAt < 0.07 ? ease(this.blinkAt / 0.07) : 1 - ease((this.blinkAt - 0.1) / 0.13);
    out.blink = Math.max(out.blink, clamp(shut));
    if (this.fidget) this.habit(out, this.fidget, q);
    const dt = this.gone;
    this.gone = 0;
    return this.weigh.settle(out, dt);
  }

  private habit(out: Pose, { kind, at, side }: { kind: Fidget; at: number; side: number }, q: number) {
    const u = at / FIDGET_SECONDS[kind];
    const k = arc(u) * q;
    const byte = this.who === 'byte';
    const up = (hand: Vec, z: number) => { hand[2] += z; };
    switch (kind) {
      case 'tilt': out.roll += side * 14 * k; out.turn += side * 4 * k; break;
      case 'around': {
        const look = Math.sin(TAU * clamp((u - 0.08) / 0.84)) * side * q;
        out.lookX = clamp(out.lookX + 0.45 * look, -0.85, 0.85);
        if (byte) { out.turn += 20 * look; out.yaw += 6 * open(look); out.nod -= 3 * k; } else { out.yaw += 16 * open(look); out.tilt += 5 * look; out.brow += 0.18 * k; }
        break;
      }
      case 'nod': out.nod += 7 * Math.sin(TAU * 2 * u) * k; break;
      case 'shrug': up(out.left.hand, 0.4 * k); up(out.right.hand, 0.25 * k); out.bob += 0.08 * k; out.roll += side * 4 * k; break;
      case 'tap': {
        const foot = side < 0 ? 0 : 4;
        const beat = Math.max(0, Math.sin(TAU * 4 * u)) * k;
        out.feet[foot + 2] += 0.17 * beat;
        out.feet[foot + 3] += side * 5 * k;
        out.shiftX -= side * 0.14 * k;
        break;
      }
      case 'sway': out.shiftX += 0.24 * Math.sin(TAU * u) * k * side; out.leanY += -2.2 * Math.sin(TAU * u) * k * side; break;
      case 'brow': out.brow += 0.34 * Math.abs(Math.sin(TAU * u)) * k; out.browTilt += 3 * k; break;
      case 'reel': out.reel += side * 200 * ease(u); break;
      case 'squint': out.lid += 0.75 * k; out.brow -= 0.18 * k; out.tilt += side * 3 * k; break;
      case 'smile': if (byte) out.eyes = out.eyes.map((e, i) => mix(e, EYES.happy[i], k)); out.roll += side * 5 * k; break;
      case 'focus': out.pupil *= 1 + 0.28 * Math.sin(TAU * 1.5 * u) * k; out.leanX += 2.5 * k; break;
    }
  }
}

type Playing = { move: MoveName; from: number; seconds: number; at: number; kind: 'cheer' | 'trick'; /** What each of them does, when they do it together. */ both?: readonly MoveName[] };

/** One spot on a page: one or two characters, what they are up to, and what comes next. */
export class Show {
  private roll: () => number;
  private cast: { actor: Actor; move: MoveName; x: number; y: number }[] = [];
  /** What they did before, while they change over to what they do now. */
  private before: { moves: MoveName[]; at: number; energy: number } | null = null;
  private change = 1;
  private t = 0;
  private energy = 1;
  private left = 0;
  private wait: number;
  private speed = 1;
  private rounds = 0;
  private trickIn: number;
  private lastTrick: MoveName | null = null;
  private lastPair = -1;
  private play: Playing | null = null;
  private playIn = 0;
  private glow = 0;
  /** What has happened so far. Only the checks read this. */
  readonly log: { at: number; what: string }[] = [];
  private clock = 0;

  constructor(private pose: CompanionPose, private mood: Mood = 'act', seed = Math.floor(Math.random() * 2 ** 31)) {
    this.roll = dice(seed);
    this.cast = this.casting();
    this.t = this.lead.rest;
    this.wait = this.between([0.5, 1.2]);
    this.trickIn = this.between(PERSONALITY[this.cast[0].actor.who].trick) * 0.75;
    if (mood === 'done') this.begin('cheer', CHEER[this.cast[0].actor.who]);
  }
  private between([from, to]: Span) { return mix(from, to, this.roll()); }
  private get lead(): Move { return MOVES[this.cast[0].move]; }
  private get solo() { return this.cast.length === 1; }

  private casting() {
    const { actors } = SCENES[this.pose];
    return actors.map((a, i) => ({
      actor: this.cast[i]?.actor.who === a.who ? this.cast[i].actor : new Actor(a.who, this.roll, actors.length > 1 ? (i ? -1 : 1) : 0),
      move: this.mood === 'working' ? BUSY[this.pose] ?? a.move : TALK[this.mood]?.[a.who] || a.move, x: a.x, y: a.y,
    }));
  }

  /** The page changed what this is about, or how it is going. They turn from one to the other. */
  set(pose: CompanionPose, mood: Mood) {
    if (pose === this.pose && mood === this.mood) return;
    const was = this.cast.map((c) => c.move);
    const finished = mood === 'done' && this.mood !== 'done';
    this.pose = pose;
    this.mood = mood;
    this.cast = this.casting();
    // One steps in for the other: what the first was in the middle of is not theirs to finish.
    if (this.cast.length !== was.length || this.cast.some((c, i) => MOVES[c.move].who !== MOVES[was[i]].who)) { this.play = null; this.playIn = 0; this.lastPlay = []; }
    if (this.cast.some((c, i) => c.move !== was[i]) && was.length === this.cast.length) {
      this.before = { moves: was, at: this.t, energy: this.energy };
      this.change = 0;
      this.t = this.lead.rest;
      this.energy = 0;
      this.left = 0;
    } else if (was.length !== this.cast.length) {
      // One became two, or two became one. A change that was still going on is about other people: let it go.
      this.before = null;
      this.change = 1;
      this.t = this.lead.rest;
      this.energy = 0;
      this.left = 0;
    }
    this.rounds = 0;
    this.wait = this.between([0.5, 1.1]);
    if (finished) this.begin('cheer', CHEER[this.cast[0].actor.who]);
  }

  private begin(kind: Playing['kind'], move: MoveName) {
    const m: Move = MOVES[move];
    this.cast[0].actor.weigh.windUp();
    if (!this.solo) { this.left = 1; return; }
    this.play = { move, from: m.rest, seconds: m.take * (kind === 'cheer' ? m.takes ?? 1 : 1) * this.between([0.94, 1.1]), at: 0, kind };
    this.log.push({ at: this.clock, what: `${kind}:${move}` });
  }

  /** A member asked for a trick. False when they can't start yet: they turn first, finish what they do, and never play in the middle of a task. */
  ask(trick: Trick): boolean {
    if (this.play || this.change < 1 || GOES_ON.has(this.mood)) return false;
    const both = this.solo ? undefined : ASKED_BOTH[trick];
    const shows = both ? both.find((name) => !name.startsWith('watch-'))! : ASKED[trick][this.cast[0].actor.who];
    // What they were showing fades out under it.
    this.left = 0;
    this.play = { move: shows, both, from: MOVES[shows].rest, seconds: MOVES[shows].take, at: 0, kind: 'trick' };
    this.trickIn = Math.max(this.trickIn, this.between(PERSONALITY[this.cast[0].actor.who].trick));
    this.log.push({ at: this.clock, what: `asked:${shows}` });
    return true;
  }

  /** True while something bigger than breathing is going on. The page draws more often then. */
  get busy() { return this.left > 0 || Boolean(this.play) || this.change < 1 || this.energy > 0.02; }

  step(seconds: number, world: World = {}) {
    // After a long pause they carry on. They don't rush to catch up.
    const dt = clamp(seconds, 0, 0.1);
    this.clock += dt;
    const { lead } = this;
    // Thinking goes on until there is an answer, the way work does.
    const working = GOES_ON.has(this.mood);
    // An answer is shown once. Nobody keeps pointing at it.
    const once = (this.mood === 'presenting' || this.mood === 'unsure') && !this.rounds;
    const performs = this.mood === 'act' || this.mood === 'done' || once || working;

    if (this.left > 0) {
      const before = this.t;
      this.t += (dt / lead.take) * this.speed;
      this.energy += (1 - this.energy) * (1 - Math.exp(-dt * 7));
      // A take is over when it comes back to its resting moment.
      if (Math.floor(this.t - lead.rest) > Math.floor(before - lead.rest)) {
        this.left -= 1;
        if (!this.left) {
          this.t = lead.rest;
          this.rounds += 1;
          const [from, to] = PERSONALITY[this.cast[0].actor.who].rest;
          // They do it less and less often. Nobody needs to see it twenty times.
          this.wait = working ? this.between([0.05, 0.9]) : this.between([from, to]) * Math.min(3, 1 + 0.35 * (this.rounds - 1));
        }
      }
    } else {
      this.energy += ((working ? 0.75 : 0) - this.energy) * (1 - Math.exp(-dt * (working ? 2 : 3.2)));
      if (performs && !this.play && this.change >= 1) {
        this.wait -= dt;
        if (this.wait <= 0) {
          this.cast.forEach(({ actor }, i) => { actor.weigh.windUp(working ? 0.35 : 0.8); if (i) actor.notice(); });
          this.left = working ? 1 + Math.floor(this.roll() * 3) : this.rounds ? 1 : lead.takes ?? 1;
          this.speed = this.between(working ? [0.9, 1.2] : [0.88, 1.08]);
          this.log.push({ at: this.clock, what: `take:${this.cast[0].move}` });
        }
      }
    }
    if (this.change < 1) this.change = Math.min(1, this.change + dt / 0.75);
    else this.before = null;

    if (this.play) {
      this.play.at += dt;
      if (this.play.at > this.play.seconds) { if (this.play.kind === 'cheer') this.glow = 5; this.play = null; this.wait = Math.max(this.wait, this.between([3, 6])); }
    } else if (!working && !this.left && !IN_TALK.has(this.mood)) {
      this.trickIn -= dt;
      if (this.trickIn <= 0 && !this.solo) {
        // Never the same one twice in a row.
        this.lastPair = (this.lastPair + 1 + Math.floor(this.roll() * (this.lastPair < 0 ? TOGETHER.length : TOGETHER.length - 1))) % TOGETHER.length;
        const both = TOGETHER[this.lastPair];
        const shows = both.find((name) => !name.startsWith('watch-'))!;
        both.forEach((name, i) => { if (name.startsWith('watch-')) this.cast[i]?.actor.notice(); else this.cast[i]?.actor.weigh.windUp(); });
        this.play = { move: shows, both, from: MOVES[shows].rest, seconds: MOVES[shows].take * this.between([1, 1.15]), at: 0, kind: 'trick' };
        this.log.push({ at: this.clock, what: `together:${shows}` });
        this.trickIn = this.between(TOGETHER_WAIT);
      } else if (this.trickIn <= 0) {
        const me = PERSONALITY[this.cast[0].actor.who];
        const choices = [...me.tricks, ...(this.mood === 'waiting' ? me.waits : [])].filter((trick) => trick !== this.lastTrick);
        this.lastTrick = choices[Math.floor(this.roll() * choices.length)];
        this.begin('trick', this.lastTrick);
        this.trickIn = this.between(me.trick);
      }
    }
    this.playIn = clamp(this.playIn + (this.play && this.play.at < this.play.seconds - 0.35 ? dt / 0.45 : -dt / 0.6));
    this.glow = Math.max(0, this.glow - dt);
    // Touch them and they play along.
    if (world.press && Math.abs(world.press.x) < 0.45 && Math.abs(world.press.y) < 0.6 && !working && !this.play && !this.left && !IN_TALK.has(this.mood)) this.trickIn = Math.min(this.trickIn, 0.25);
    const quiet = this.quiet;
    for (const { actor } of this.cast) actor.step(dt, world, quiet, this.mood === 'waiting');
  }
  private get quiet() { return clamp(1 - 0.75 * this.energy - 0.9 * this.playIn); }

  private lastPlay: Pose[] = [];
  /** What each of them looks like right now. */
  poses(): Pose[] {
    const quiet = this.quiet;
    return this.cast.map(({ actor, move }, i) => {
      let now = MOVES[move].play(((this.t % 1) + 1) % 1, this.energy);
      if (this.before) {
        const old = MOVES[this.before.moves[i]];
        now = mixPose(old.play(((this.before.at % 1) + 1) % 1, this.before.energy * (1 - ease(this.change))), now, ease(this.change));
      }
      if (this.glow > 0 && actor.who === 'byte') now = { ...now, eyes: now.eyes.map((x, k) => mix(x, EYES.happy[k], ease(this.glow * 2))) };
      if (this.play) {
        const m: Move = MOVES[this.play.both?.[i] ?? this.play.move];
        const takes = this.play.kind === 'cheer' ? m.takes ?? 1 : 1;
        const u = Math.min(0.9999, this.play.at / this.play.seconds);
        this.lastPlay[i] = m.play((this.play.from + u * takes) % 1, 1);
      }
      if (this.playIn > 0 && this.lastPlay[i]) now = mixPose(now, this.lastPlay[i], ease(this.playIn));
      return actor.live(now, quiet, move.endsWith('-ready'));
    });
  }

  drawings(): Drawing[] {
    return this.poses().map((p, i) => draw(this.cast[i].actor.who, p, shift(this.cast[i].x, this.cast[i].y, 0)));
  }
  get scene() { return SCENES[this.pose]; }
  get blinks() { return this.cast.map((c) => c.actor.blinks); }
}
