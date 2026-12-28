/**
 * How Flare stands, feels and moves. A pose is a set of targets; springs carry Flare from one to the next.
 *
 * z steps the camera back when a pose needs more room, cx slides it sideways. up lifts Flare off the floor, y bobs the
 * body over planted feet, sq squashes (minus) and stretches (plus).
 * hx hy hz nod, turn and tilt the head. shut closes the mane over the face, flare is how proud it stands, spin turns it.
 * lid low wink, bh ba bs (brow height, worry, one up), mo ms mw mk (mouth open, smile, wide, crooked).
 * L is the arm on the left of the screen, R the one on the right: p where the wrist goes, f where the fingers point,
 * q where the palm faces, e which way the elbow bends, c how curled, i the pointing finger on its own, t the thumb.
 * T is where the tail holds the mic, and how it leans.
 *
 * anim(s, t, p) adds the movement: t runs forever, p starts at 0 when the pose starts.
 */
const REST = {
  x: 0, y: 0, up: 0, z: 1, cx: 0, ry: 0.36, lx: 0, lz: 0, by: 0, sq: 0,
  hx: 0, hy: 0, hz: 0, shut: 0, flare: 1, spin: 0,
  lid: 0.1, low: 0, wink: 0, tilt: 0.1, pupil: 0.66, gx: 0, gy: 0, bh: 0.14, ba: 0.22, bs: 0,
  mo: 0.42, ms: 0.85, mw: 1, mk: 0,
  // This hand hangs a little wider, so the roll of tape on his hip always shows
  L: { p: [-1.23, 0.03, 0.34], f: [0.06, -1, 0.2], q: [0.95, 0, -0.3], e: [-0.45, 0.1, -0.12], c: 0.5, i: 0.42, t: 0.15 },
  R: { p: [1.1, 0.1, 0.36], f: [-0.12, -1, 0.2], q: [-0.92, 0, -0.35], e: [0.45, 0.1, -0.12], c: 0.5, i: 0.42, t: 0.25 },
  T: [-1.72, 0.3, -0.35, -0.3],
  fl: [-0.44, 0, 0.12], fr: [0.46, 0, -0.02], tl: -0.2, tr: 0.32, pl: 0, pr: 0,
  sl: 0, so: 0,
};

const clamp01 = (x) => Math.max(0, Math.min(1, x));
const ramp = (x, a, b) => clamp01((x - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
/** Up and back down between a and b, soft at both ends. */
const bump = (x, a, b) => (x <= a || x >= b ? 0 : Math.sin(((x - a) / (b - a)) * Math.PI) ** 2);
const { sin, cos, PI } = Math;
const TAU = PI * 2;

/** Standing still is never still: the weight goes from one foot to the other and the head has its own ideas. */
function idle(s, t) {
  const w = sin(t * 0.72) * 0.7 + sin(t * 0.31 + 1.3) * 0.3;
  s.x += w * 0.045; s.lz += w * -0.022; s.hz += w * 0.03 + sin(t * 0.53) * 0.02;
  s.T[0] += sin(t * 1.05) * 0.1; s.T[1] += sin(t * 0.8 + 1) * 0.09; s.T[3] += sin(t * 1.05 + 0.6) * 0.14;
}

/**
 * One foot through a step. f runs 0 to 1: contact, down, passing, up. It is on the floor for the first 60% and slides
 * back at one steady speed there, the speed the ground moves, so it never skates.
 */
export const STANCE = 0.6;
function foot(f, S, high) {
  const k = ((f % 1) + 1) % 1;
  if (k < STANCE) {
    const g = k / STANCE;
    return { z: S - 2 * S * g, y: 0, pitch: g < 0.16 ? -0.42 * (1 - ease(g / 0.16)) : g > 0.62 ? 0.62 * ease((g - 0.62) / 0.38) : 0 };
  }
  const g = (k - STANCE) / (1 - STANCE);
  return { z: -S + 2 * S * ease(g), y: high * sin(g * PI) ** 0.9 * (1 - 0.25 * g), pitch: g < 0.55 ? 0.62 + 0.1 * sin(g * 5) - 0.62 * ease(g / 0.55) : -0.42 * ease((g - 0.55) / 0.45) };
}
/** beats: steps in a second. S: half a stride. */
function gait(s, t, { beats, S, high, sway, swing }) {
  const f = (t * beats) / 2;
  const l = foot(f, S, high);
  const r = foot(f + 0.5, S, high);
  s.fl[2] += l.z; s.fl[1] += l.y; s.pl += l.pitch;
  s.fr[2] += r.z; s.fr[1] += r.y; s.pr += r.pitch;
  const c = f * TAU;
  // Lowest just after the heel lands, highest as it pushes off
  const bob = -cos((f * 2 - 0.2) * TAU);
  s.y += bob * 0.062 + 0.01; s.sq += bob * 0.022;
  s.x += sin(c) * -0.05 * sway; s.lz += sin(c) * 0.05 * sway; s.hz -= sin(c - 0.5) * 0.055 * sway;
  s.by += cos(c) * 0.16; s.hy -= cos(c) * 0.13; s.hx += cos((f * 2 - 0.42) * TAU) * 0.035;
  const arm = (h, k) => { const a = cos(c - 0.35) * k; h.p[2] += a * swing; h.p[1] += Math.abs(a) * 0.1; h.f[2] += cos(c - 1.0) * k * 0.55; };
  arm(s.L, -1); arm(s.R, 1);
  s.T[0] += sin(c - 0.8) * 0.16; s.T[1] += cos((f * 2 - 0.5) * TAU) * 0.08; s.T[3] += sin(c - 1.3) * 0.3;
}

/** The board stands on his open palm, and his fingers close over the front of it (rig.js). */
const SLATE_R = { p: [1.4, 0.62, 0.72], f: [-0.1, -0.05, 1], q: [0, 1, 0.05], e: [0.4, -0.55, 0], c: 0.82, i: 0.82, t: 0.95 };
const UP = (side) => ({ p: [side * 1.72, 1.72, 0.3], f: [side * 0.28, 1, 0.1], q: [side * -0.15, 0, 1], e: [side * 0.62, -0.45, 0], c: 0.02, i: 0, t: 0.8 });

export const POSES = {
  stand: { anim: idle },
  /** Thumbs up and a wink that comes and goes. */
  thumbs: {
    hz: -0.07, flare: 1.08, mo: 0.5, ms: 1, mk: 0.4, bs: 0.6,
    R: { p: [1.42, 0.62, 0.72], f: [-0.62, 0.04, 0.78], q: [-0.78, 0, -0.62], e: [0.3, -0.5, 0], c: 1, i: 1, t: 1 },
    anim: (s, t, p) => { idle(s, t); s.R.p[1] += bump(p, 0.18, 0.6) * 0.16 - bump(p, 0, 0.22) * 0.12; s.wink += Math.max(bump(p, 0.5, 1.15), bump((p + 1) % 6.4, 4.6, 5.3)); },
  },
  /** Dips, throws the arm up, waves from the elbow, rests, waves again. */
  wave: {
    z: 1.03, cx: 0.12, ry: 0.28, hz: 0.09, lz: -0.045, flare: 1.12, mo: 0.72, ms: 1, mw: 1.05, bh: 0.55, pupil: 0.8, lid: 0.03,
    R: { ...UP(1), p: [1.82, 1.42, 0.45] },
    anim: (s, t, p) => {
      idle(s, t);
      const dip = bump(p, 0, 0.3);
      s.R.p[1] -= dip * 0.5; s.R.p[0] -= dip * 0.2; s.sq -= dip * 0.07; s.hx += dip * 0.1;
      const loop = p % 3.4;
      const go = ease(ramp(loop, 0.25, 0.5)) * (1 - ease(ramp(loop, 2.1, 2.75)));
      const w = sin((loop - 0.25) * 11.5);
      const late = sin((loop - 0.25) * 11.5 - 0.7);
      s.R.p[0] += w * 0.23 * go; s.R.p[1] -= Math.abs(w) * 0.05 * go; s.R.f[0] += late * 0.62 * go;
      s.lz += sin((loop - 0.25) * 5.75) * 0.02 * go; s.hz += sin((loop - 0.25) * 5.75 - 0.6) * 0.04 * go;
      s.R.c += (1 - go) * 0.12;
    },
  },
  /** Holds the board up. Click it, it claps. */
  slate: {
    z: 1.1, cx: 0.34, ry: 0.26, hz: -0.05, hy: 0.08, mo: 0.5, ms: 0.95, bh: 0.3, bs: 0.3, flare: 1.05,
    R: SLATE_R,
    L: { p: [-1.02, 0.3, 0.62], f: [0.7, -0.5, 0.4], q: [0.3, -0.4, -0.85], e: [-0.85, 0.05, -0.2], c: 0.8, i: 0.8, t: 0.2 },
    sl: 1, so: 0.5, anim: idle,
  },
  pointL: {
    z: 1.08, cx: -0.3, ry: -0.12, hy: -0.2, gx: -0.8, lz: 0.05, mo: 0.62, bh: 0.45, flare: 1.08,
    L: { p: [-1.78, 0.86, 0.72], f: [-1, 0.12, 0.25], q: [0.05, -1, 0.1], e: [0, -0.4, 0.1], c: 1, i: 0, t: 0.35 },
    T: [1.95, 0.25, -0.35, 0.3],
    anim: (s, t, p) => { idle(s, t); const k = bump(p % 1.5, 0.2, 0.75); s.L.p[0] -= k * 0.16 - bump(p, 0, 0.25) * 0.35; s.lz += k * 0.02; s.hx += k * 0.04; },
  },
  pointR: {
    T: [-1.92, 0.25, -0.3, -0.3], z: 1.08, cx: 0.3, ry: 0.3, hy: 0.2, gx: 0.8, lz: -0.05, mo: 0.62, bh: 0.45, flare: 1.08,
    R: { p: [1.78, 0.86, 0.72], f: [1, 0.12, 0.25], q: [-0.05, -1, 0.1], e: [0, -0.4, 0.1], c: 1, i: 0, t: 0.35 },
    anim: (s, t, p) => { idle(s, t); const k = bump(p % 1.5, 0.2, 0.75); s.R.p[0] += k * 0.16 - bump(p, 0, 0.25) * 0.35; s.lz -= k * 0.02; s.hx += k * 0.04; },
  },
  pointD: {
    ry: 0.2, hx: 0.16, gy: -0.75, mo: 0.55, bh: 0.35,
    R: { p: [1.42, 0.22, 0.95], f: [0.1, -1, 0.35], q: [0, -0.3, -1], e: [0.55, 0.35, 0], c: 1, i: 0, t: 0.3 },
    anim: (s, t, p) => { idle(s, t); const k = bump(p % 1.5, 0.2, 0.75); s.R.p[1] -= k * 0.16; s.hx += k * 0.05; },
  },
  pointU: {
    ry: 0.22, hx: -0.15, gy: 0.85, mo: 0.6, ms: 0.7, mw: 0.85, bh: 0.9, lid: 0, pupil: 0.8,
    R: { p: [1.78, 1.55, 0.5], f: [0.12, 1, 0.1], q: [0, 0, 1], e: [0.5, -0.4, 0], c: 1, i: 0, t: 0.3 },
    anim: (s, t, p) => { idle(s, t); s.R.p[1] += bump(p % 1.5, 0.2, 0.75) * 0.14 - bump(p, 0, 0.25) * 0.3; },
  },
  /** Points at one exact spot. steer() below sets the arm, the eyes and the lean for wherever that spot is. */
  aim: {
    mo: 0.62, bh: 0.45, flare: 1.08,
    anim: (s, t, p) => { idle(s, t); const k = bump((p + 0.2) % 1.5, 0.2, 0.75) * 0.16; const h = s.side < 0 ? s.L : s.R; for (let i = 0; i < 3; i += 1) h.p[i] += h.f[i] * k; s.hx += k * 0.2; },
  },
  think: {
    ry: 0.2, hz: 0.13, hx: -0.04, gx: 0.5, gy: 0.75, mo: 0, ms: 0.12, mw: 0.62, mk: 0.7, bs: 0.9, ba: 0.1, lid: 0.22, flare: 0.94,
    R: { p: [0.78, 0.74, 1.12], f: [-0.45, 0.85, 0.1], q: [0.1, 0, -1], e: [0.8, -0.7, 0.2], c: 1, i: 0.12, t: 0.12 },
    L: { p: [-0.12, 0.34, 0.98], f: [1, 0.1, 0.1], q: [0, 0, -1], e: [-0.85, -0.45, 0.35], c: 0.8, i: 0.8, t: 0.2 },
    anim: (s, t, p) => { idle(s, t); s.spin += ease(ramp(p % 4.2, 0.4, 1.6)) * (TAU / 9) * 2; const tap = bump(p % 1.9, 0.9, 1.15) + bump(p % 1.9, 1.15, 1.4); s.R.f[1] -= tap * 0.25; s.R.p[2] -= tap * 0.05; s.gx -= ease(ramp(p % 5, 2.4, 2.8)) * 1.0; },
  },
  /** Crouch, throw, hang, land, bounce. */
  cheer: {
    z: 1.18, ry: 0.22, mo: 1, ms: 1, mw: 1.12, bh: 0.9, lid: 0, low: 0.16, flare: 1.22, pupil: 0.85,
    L: UP(-1), R: UP(1),
    anim: (s, t, p) => {
      const k = (p % 1.04) / 1.04;
      const crouch = bump(k, 0.02, 0.34);
      const fly = ramp(k, 0.24, 0.72);
      const up = fly > 0 && fly < 1 ? 4 * fly * (1 - fly) : 0;
      const land = bump(k, 0.71, 0.97);
      s.up += up * 0.74;
      s.y -= crouch * 0.24 + land * 0.2;
      s.sq += -0.13 * crouch - 0.15 * land + 0.13 * bump(k, 0.2, 0.44) + 0.05 * bump(k, 0.56, 0.74);
      const tuck = bump(k, 0.27, 0.7);
      s.fl[1] += tuck * 0.2; s.fr[1] += tuck * 0.32; s.fl[2] -= tuck * 0.22; s.fr[2] -= tuck * 0.12; s.pl += tuck * 0.62; s.pr += tuck * 0.45;
      for (const h of [s.L, s.R]) { h.p[1] += -0.75 * crouch + 0.2 * up - 0.28 * land; h.p[0] *= 1 + 0.1 * crouch + 0.08 * land; h.f[1] -= 0.8 * crouch; }
      s.hx += 0.16 * crouch - 0.14 * bump(k, 0.24, 0.6) + 0.14 * land; s.flare += 0.16 * bump(k, 0.44, 0.92) - 0.1 * bump(k, 0.22, 0.46);
      s.mo -= 0.45 * crouch; s.low += 0.4 * land; s.T[1] += -0.35 * up + 0.35 * land; s.hz += sin(p * 3.02) * 0.06;
    },
  },
  /** Fists on hips. The director. */
  proud: {
    ry: 0.28, lx: -0.07, hx: -0.07, mo: 0, ms: 0.8, mw: 0.9, mk: 0.6, bs: 0.7, ba: -0.25, lid: 0.26, flare: 1.18,
    L: { p: [-0.93, 0.16, 0.16], f: [0.85, -0.3, 0.42], q: [0.35, -0.3, -0.9], e: [-1.15, 0.12, -0.35], c: 0.95, i: 0.95, t: 0.1 },
    R: { p: [0.93, 0.16, 0.2], f: [-0.85, -0.3, 0.42], q: [-0.35, -0.3, -0.9], e: [1.15, 0.12, -0.35], c: 0.95, i: 0.95, t: 0.1 },
    fl: [-0.54, 0, 0.1], fr: [0.56, 0, 0.02],
    anim: (s, t, p) => { idle(s, t); s.flare += bump(p, 0.1, 0.9) * 0.2; s.pr -= bump(p % 1.1, 0.5, 0.85) * 0.22; },
  },
  /** Leans in over an edge: only the top half shows. */
  peek: {
    ry: 0.1, hz: 0.1, lx: 0.06, lid: 0, bh: 0.8, mo: 0.35, mw: 0.8, pupil: 0.85,
    L: { p: [-0.95, 0.62, 1.1], f: [0.05, 0.5, 0.9], q: [0, -1, 0.4], e: [-0.6, -0.3, 0], c: 0.55, i: 0.55, t: 0.3 },
    R: { p: [0.95, 0.62, 1.12], f: [-0.05, 0.5, 0.9], q: [0, -1, 0.4], e: [0.6, -0.3, 0], c: 0.55, i: 0.55, t: 0.3 }, anim: idle,
  },
  sit: {
    y: -0.66, ry: 0.26, mo: 0.5, ms: 0.95,
    L: { p: [-1.12, 0.02, 0.1], f: [-0.25, -0.62, 0.7], q: [0.1, -0.7, -0.7], e: [-0.4, 0.1, -0.3], c: 0.4, i: 0.4, t: 0.35 },
    R: { p: [1.12, 0.02, 0.12], f: [0.25, -0.62, 0.7], q: [-0.1, -0.7, -0.7], e: [0.4, 0.1, -0.3], c: 0.4, i: 0.4, t: 0.35 },
    fl: [-0.6, 0.0, 1.02], fr: [0.62, 0.0, 0.98], tl: -0.42, tr: 0.46, pl: -0.95, pr: -0.95, T: [-1.55, 0.55, -0.3, -0.25],
    anim: (s, t) => { idle(s, t); s.x = 0; s.tl += sin(t * 2.6) * 0.2; s.tr += sin(t * 2.6 + 0.4) * 0.2; },
  },
  walk: {
    ry: 0.98, lx: 0.07, hy: -0.12, mo: 0.45, ms: 0.95, z: 1.04,
    L: { p: [-0.98, 0.16, 0.2], f: [0.05, -1, 0.15], q: [1, 0, 0.1], e: [-0.3, 0, -0.3], c: 0.7, i: 0.7, t: 0.2 },
    R: { p: [0.98, 0.16, 0.2], f: [-0.05, -1, 0.15], q: [-1, 0, 0.1], e: [0.3, 0, -0.3], c: 0.7, i: 0.7, t: 0.2 },
    fl: [-0.32, 0, 0.02], fr: [0.32, 0, 0.02], tl: -0.04, tr: 0.06, T: [-0.9, 0.62, -1.25, -0.1],
    anim: (s, t) => gait(s, t, { beats: 2.3, S: 0.5, high: 0.3, sway: 1, swing: 0.52 }),
  },
  /** Walking toward you. For the trip down the story line. */
  stroll: {
    ry: 0.16, lx: 0.05, gy: -0.3, mo: 0.55, ms: 1,
    L: { p: [-1.0, 0.16, 0.24], f: [0.05, -1, 0.2], q: [1, 0, 0.1], e: [-0.35, 0, -0.25], c: 0.7, i: 0.7, t: 0.2 },
    R: { p: [1.0, 0.16, 0.24], f: [-0.05, -1, 0.2], q: [-1, 0, 0.1], e: [0.35, 0, -0.25], c: 0.7, i: 0.7, t: 0.2 },
    fl: [-0.36, 0, 0], fr: [0.36, 0, 0], tl: -0.06, tr: 0.06,
    anim: (s, t) => gait(s, t, { beats: 2.5, S: 0.44, high: 0.38, sway: 1.5, swing: 0.5 }),
  },
  /** Both palms up toward something beside or under Flare. */
  present: {
    z: 1.1, ry: 0.16, mo: 0.75, ms: 1, mw: 1.05, bh: 0.55, flare: 1.12,
    L: { p: [-1.6, 0.56, 0.78], f: [-0.75, 0.1, 0.65], q: [0, 1, 0.12], e: [-0.15, -0.55, 0], c: 0.12, i: 0.08, t: 0.75 },
    R: { p: [1.6, 0.56, 0.78], f: [0.75, 0.1, 0.65], q: [0, 1, 0.12], e: [0.15, -0.55, 0], c: 0.12, i: 0.08, t: 0.75 },
    T: [-1.35, 0.1, -0.9, -0.3],
    anim: (s, t, p) => { idle(s, t); const k = bump(p % 2.6, 0.1, 0.9) * 0.14; s.L.p[1] += k; s.R.p[1] += bump(p % 2.6, 0.2, 1.0) * 0.14; },
  },
  /** On the phone. */
  call: {
    ry: 0.24, hz: -0.1, mo: 0.4, ms: 0.9, bh: 0.3,
    R: { p: [1.5, 1.0, 0.86], f: [-0.95, -0.12, 0.28], q: [-0.28, 0, -0.95], e: [0.55, -0.6, 0], c: 1, i: 1, t: 1 },
    anim: (s, t) => { idle(s, t); s.mo += (sin(t * 9) * 0.5 + sin(t * 5.3) * 0.5) * 0.24; s.hx += sin(t * 2.6) * 0.03; },
  },
  /** The mane folds shut like a sleeping bag. */
  sleep: {
    shut: 1, lid: 1, lx: 0.12, hx: 0.18, hz: 0.08, flare: 0.98, y: -0.05, mo: 0, ms: 0.3,
    anim: (s, t) => { const b = sin(t * 1.3); s.sq += b * 0.022; s.shut -= 0.035 + b * 0.03; s.hx += b * 0.025; s.T[1] -= 0.3; },
  },
  /** The mic comes round to hear you. */
  listen: {
    ry: 0.2, hz: 0.17, hy: 0.12, hx: 0.05, mo: 0, ms: 0.75, mw: 0.8, bh: 0.5, bs: 0.3, lid: 0.04, pupil: 0.8,
    R: { p: [1.42, 1.3, 0.62], f: [-0.25, 1, 0.15], q: [-0.6, 0, 0.8], e: [0.55, -0.5, 0], c: 0.22, i: 0.2, t: 0.5 },
    T: [-1.42, 0.62, 0.95, 0.5],
    anim: (s, t, p) => { idle(s, t); const nod = bump(p % 2.4, 0.8, 1.15) + bump(p % 2.4, 1.15, 1.5); s.hx += nod * 0.1; },
  },
  shrug: {
    ry: 0.18, hz: 0.14, hx: 0.02, mo: 0.06, ms: -0.3, mw: 0.75, mk: 0.4, bh: 0.7, ba: 0.55, flare: 0.94, y: 0.03,
    L: { p: [-1.42, 0.82, 0.6], f: [-0.8, 0.35, 0.4], q: [0.1, 1, 0.2], e: [-0.3, -0.75, 0], c: 0.15, i: 0.1, t: 0.7 },
    R: { p: [1.42, 0.82, 0.6], f: [0.8, 0.35, 0.4], q: [-0.1, 1, 0.2], e: [0.3, -0.75, 0], c: 0.15, i: 0.1, t: 0.7 },
    anim: (s, t, p) => { idle(s, t); const k = bump(p, 0.05, 0.7); s.L.p[1] += k * 0.16; s.R.p[1] += k * 0.16; s.sq += k * 0.04; },
  },
  /** Something needs fixing. Never cross with you. */
  oops: {
    ry: 0.18, hx: 0.08, hz: -0.1, mo: 0.24, ms: -0.35, mw: 0.62, bh: 0.6, ba: 0.95, flare: 0.86, lid: 0, pupil: 0.95,
    L: { p: [-0.42, 0.78, 1.12], f: [0.3, 0.95, 0.1], q: [0.4, 0, -0.9], e: [-0.9, -0.5, 0.1], c: 0.45, i: 0.4, t: 0.3 },
    R: { p: [0.42, 0.78, 1.14], f: [-0.3, 0.95, 0.1], q: [-0.4, 0, -0.9], e: [0.9, -0.5, 0.1], c: 0.45, i: 0.4, t: 0.3 },
    anim: (s, t, p) => { idle(s, t); s.hy += sin(p * 13) * 0.12 * (1 - ramp(p, 0.1, 0.8)); },
  },
  /** Busy: the mane turns like a lens finding focus while the site does its job. */
  work: {
    ry: 0.14, lid: 0.24, low: 0.1, ba: -0.4, bh: -0.1, mo: 0, ms: 0.4, mw: 0.6, mk: 0.6, gy: -0.45, hx: 0.1,
    L: { p: [-0.84, 0.44, 0.92], f: [0.2, 0.15, 0.95], q: [0.2, -1, 0.2], e: [-0.75, -0.25, 0], c: 0.4, i: 0.35, t: 0.4 },
    R: { p: [0.84, 0.44, 0.92], f: [-0.2, 0.15, 0.95], q: [-0.2, -1, 0.2], e: [0.75, -0.25, 0], c: 0.4, i: 0.35, t: 0.4 },
    anim: (s, t, p) => {
      idle(s, t);
      // A focus pull: turns hard one way, creeps back, turns on
      const n = Math.floor(p / 1.1); const k = (p / 1.1) % 1;
      s.spin += (n + ease(ramp(k, 0.05, 0.6)) * 1.18 - ease(ramp(k, 0.6, 0.95)) * 0.18) * (TAU / 9) * 2;
      s.flare += bump(k, 0.05, 0.6) * 0.1;
      s.L.p[1] += Math.max(0, sin(t * 13)) * 0.1; s.R.p[1] += Math.max(0, -sin(t * 13)) * 0.1; s.gx += sin(t * 3.1) * 0.4;
    },
  },
};

/**
 * The signature move. Flare sizes you up, the mane slams shut like a shutter, the flash goes, and out comes the grin.
 * Laid over whatever pose is running. k is seconds since it started.
 */
export const SNAP = { shut: 0.62, flash: 0.7, opens: 0.92, ends: 1.75 };
export function snap(s, k) {
  const aim = ease(ramp(k, 0, 0.26)) * (1 - ease(ramp(k, 0.98, 1.2)));
  const wind = bump(k, 0.24, 0.66);
  const shut = k < SNAP.opens ? ramp(k, 0.55, SNAP.shut) ** 2 : 1 - ease(ramp(k, SNAP.opens, 1.12));
  const kick = bump(k, SNAP.shut, 0.86);
  const pop = bump(k, 0.96, 1.5);
  const out = ease(ramp(k, 0.98, 1.16)) * (1 - ease(ramp(k, 1.5, SNAP.ends)));
  s.shut = Math.max(s.shut, shut);
  s.y -= aim * 0.12 + kick * 0.08; s.sq += -0.07 * aim - 0.1 * kick + 0.1 * pop;
  s.up += bump(k, 0.98, 1.42) * 0.26;
  s.lx += aim * 0.1 - kick * 0.12; s.hx += aim * 0.05 - kick * 0.1; s.hy *= 1 - aim * 0.7;
  s.wink += aim * (1 - ramp(k, 0.9, 0.95)); s.lid += aim * 0.18; s.ba -= aim * 0.6; s.bh -= aim * 0.35;
  s.mo += (0.02 - s.mo) * aim + out * 0.7; s.ms += (0.6 - s.ms) * aim; s.mk += aim * 0.6;
  s.flare += wind * 0.24 + pop * 0.3; s.spin += ease(ramp(k, SNAP.opens, 1.4)) * (TAU / 9) * 2;
  // Two paws make a frame, finger up and thumb in, the way a director looks at a shot. One finger clicks.
  const hold = (h, side) => {
    const to = { p: [side * 1.12, 1.3, 1.2], f: [side * -0.04, 1, 0.06], q: [side * -0.12, 0, 1], e: [side * 0.7, -0.5, 0.1] };
    for (const key of ['p', 'f', 'q', 'e']) for (let i = 0; i < 3; i += 1) h[key][i] += (to[key][i] - h[key][i]) * aim;
    h.c += (1 - h.c) * aim; h.i += ((side > 0 ? 0.04 + 0.75 * bump(k, 0.5, 0.78) : 0.04) - h.i) * aim; h.t += (0 - h.t) * aim;
    h.p[1] += out * 0.2; h.p[0] += side * out * 0.35;
  };
  if (s.sl < 0.02) { hold(s.L, -1); hold(s.R, 1); }
  s.T[1] += kick * 0.3;
}

/* Where the hand goes for up, straight out and down, on the right side. The left is the same thing mirrored. */
const REACH = [
  { p: [1.78, 1.5, 0.52], q: [0, 0, 1], e: [0.5, -0.4, 0] },
  { p: [1.74, 0.86, 0.72], q: [-0.05, -1, 0.1], e: [0, -0.4, 0.1] },
  { p: [1.42, 0.22, 0.92], q: [0, -0.3, -1], e: [0.55, 0.35, 0] },
];
/**
 * Turns the aim pose toward a spot. side: 1 for the arm on the right of the screen, -1 for the left. out and up are how
 * far the spot is from the shoulder. The finger is set in the room and not on the body, so it stays true as Flare turns.
 */
export function steer(s, side, out, up) {
  const rise = Math.atan2(up, Math.max(0.0001, out)) / (PI / 2);
  const k = Math.min(1, Math.abs(rise));
  const [a, b] = rise > 0 ? [REACH[1], REACH[0]] : [REACH[1], REACH[2]];
  const h = side > 0 ? s.R : s.L;
  const rest = side > 0 ? REST.L : REST.R;
  const other = side > 0 ? s.L : s.R;
  for (const key of ['p', 'q', 'e']) for (let i = 0; i < 3; i += 1) h[key][i] = (a[key][i] + (b[key][i] - a[key][i]) * k) * (i === 0 ? side : 1);
  for (const key of ['p', 'f', 'q', 'e']) for (let i = 0; i < 3; i += 1) other[key][i] = rest[key][i];
  Object.assign(h, { c: 1, i: 0, t: 0.3 });
  Object.assign(other, { c: rest.c, i: rest.i, t: rest.t });
  const level = 1 - k;
  s.ry = side > 0 ? 0.26 : -0.08; s.cx = side * 0.28 * level; s.z = 1.05 + 0.03 * level;
  s.hy = side * 0.2 * level; s.hx = -0.15 * Math.max(0, rise) + 0.16 * Math.max(0, -rise); s.lz = side * -0.05 * level;
  s.gx = side * 0.8 * level + side * 0.25 * k; s.gy = clamp01(rise) * 0.85 - clamp01(-rise) * 0.75;
  s.T = side < 0 ? [1.95, 0.25, -0.35, 0.3] : [-1.92, 0.25, -0.3, -0.3];
  return h;
}
/** Sets the finger along a direction on the screen, whichever way the body faces. */
export function finger(h, x, y, turn) {
  const l = Math.hypot(x, y) || 1;
  const X = x / l; const Y = y / l; const Z = 0.12;
  h.f[0] = X * cos(turn) - Z * sin(turn); h.f[1] = Y; h.f[2] = X * sin(turn) + Z * cos(turn);
}

const clone = (v) => (Array.isArray(v) ? v.slice() : v && typeof v === 'object' ? { ...v, p: v.p.slice(), f: v.f.slice(), q: v.q.slice(), e: v.e.slice() } : v);
/** A full pose: the rest pose with this one's changes on top. */
export function pose(name) {
  const over = POSES[name] || POSES.stand;
  const out = {};
  for (const key of Object.keys(REST)) out[key] = clone(over[key] !== undefined ? over[key] : REST[key]);
  return out;
}

/* Flatten to numbers for the springs, and back. */
export const KEYS = [];
for (const key of Object.keys(REST)) {
  const v = REST[key];
  if (Array.isArray(v)) v.forEach((_, i) => KEYS.push([key, i]));
  else if (typeof v === 'object') for (const k of Object.keys(v)) { if (Array.isArray(v[k])) v[k].forEach((_, i) => KEYS.push([key, k, i])); else KEYS.push([key, k]); }
  else KEYS.push([key]);
}
export function flat(p, out) {
  KEYS.forEach((k, i) => { let v = p; for (const s of k) v = v[s]; out[i] = v; });
  return out;
}
export function unflat(a, p) {
  KEYS.forEach((k, i) => { let o = p; for (let n = 0; n < k.length - 1; n += 1) o = o[k[n]]; o[k[k.length - 1]] = a[i]; });
  return p;
}
/**
 * How each part answers a new pose: stiffness and drag. Eyes go first, the face and hands next, the body after,
 * the mane and tail last. Less drag than it takes to stop dead, so everything runs a little past and comes back.
 */
export const FEEL = KEYS.map(([k, , n]) => {
  if (['gx', 'gy', 'lid', 'low', 'wink', 'pupil'].includes(k)) return [260, 27];
  if (['so', 'sl', 'shut'].includes(k)) return [230, 26];
  if (['bh', 'ba', 'bs', 'mo', 'ms', 'mw', 'mk', 'tilt'].includes(k)) return [210, 22];
  if (k === 'hx' || k === 'hy' || k === 'hz') return [105, 13.5];
  if (k === 'L' || k === 'R') return n === undefined ? [150, 19] : [118, 13.8];
  if (k === 'flare') return [130, 11];
  if (k === 'T') return [58, 8.6];
  if (k === 'spin') return [60, 13];
  return [84, 12.4];
});

/** One hop, with a crouch before it and a squash after. Ends at HOP seconds. */
export const HOP = 0.95;
export function hop(s, k, power) {
  const air = 0.44 * Math.sqrt(power);
  const g = ramp(k, 0.16, 0.16 + air);
  const crouch = bump(k, 0, 0.24);
  const land = bump(k, 0.14 + air, 0.42 + air);
  s.up += 4 * g * (1 - g) * 0.62 * power;
  s.y -= (crouch * 0.18 + land * 0.17) * power; s.sq += (-0.1 * crouch + 0.1 * bump(k, 0.13, 0.36) - 0.13 * land) * power;
  const tuck = bump(k, 0.18, 0.14 + air) * power;
  s.pl += tuck * 0.5; s.pr += tuck * 0.36; s.fl[1] += tuck * 0.1; s.fr[1] += tuck * 0.16;
  s.L.p[1] += (tuck * 0.3 - land * 0.16) * power; s.R.p[1] += (tuck * 0.2 - land * 0.16) * power;
  s.hx += (crouch - tuck * 0.6 + land) * 0.1 * power;
}
