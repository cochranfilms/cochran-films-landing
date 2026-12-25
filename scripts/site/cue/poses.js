/**
 * How Cue stands, points and moves. A pose is a set of targets; springs carry Cue from one to the next.
 * z steps the camera back when a pose needs more room, cx slides it sideways.
 * L is the arm on the left of the screen, R the one on the right.
 * Hands: p where the wrist goes, f where the fingers point, q where the palm faces, e which way the elbow bends,
 * c how curled the fingers are, i the pointing finger on its own, t the thumb (0 tucked, 1 up).
 */
const REST = {
  x: 0, y: 0, z: 1, cx: 0, ry: 0.6, lx: 0, lz: 0, by: 0, sq: 0,
  lid: 0.3, low: 0, tilt: -0.05, pupil: 0.55, gx: 0, gy: 0,
  L: { p: [-1.86, -0.42, 0.42], f: [0.2, -1, 0.25], q: [0.75, 0.1, 0.7], e: [-0.55, 0.1, -0.1], c: 0.86, i: 0.86, t: 0.1 },
  R: { p: [1.98, -0.02, 0.86], f: [-1, 0.1, 0.12], q: [0.05, 0, 1], e: [0.35, -0.6, 0], c: 1, i: 1, t: 1 },
  fl: [-0.56, 0, 0.18], fr: [0.6, 0, 0.02], tl: -0.18, tr: 0.32, pl: 0, pr: 0,
  sl: 0, so: 0,
};

export const POSES = {
  /** Thumbs up, half a smile. The one on the poster. */
  thumbs: {},
  stand: {
    R: { p: [1.86, -0.4, 0.42], f: [-0.2, -1, 0.25], q: [-0.75, 0.1, 0.7], e: [0.55, 0.1, -0.1], c: 0.8, i: 0.8, t: 0.2 },
  },
  wave: {
    z: 1.04, cx: 0.1, ry: 0.5, lid: 0.12, low: 0.12, pupil: 0.8, tilt: 0.03, lz: -0.05,
    R: { p: [2.02, 1.5, 0.5], f: [0.18, 1, 0.1], q: [-0.1, -0.1, 1], e: [0.5, -0.4, 0], c: 0.06, i: 0.04, t: 0.72 },
    anim: (s, t) => { const w = Math.sin(t * 8.2); s.R.p[0] += w * 0.13; s.R.f[0] += w * 0.42; s.lz += Math.sin(t * 4.1) * 0.018; },
  },
  /** Holds the board up. Click it, it claps. */
  slate: {
    z: 1.13, cx: 0.42, ry: 0.42, lid: 0.2, pupil: 0.66, low: 0.06,
    R: { p: [1.74, 0.66, 1.16], f: [0.05, 1, -0.2], q: [-0.2, 0, -1], e: [0.55, -0.55, 0], c: 0.62, i: 0.62, t: 0.7 },
    L: { p: [-1.74, 0.0, 0.7], f: [0.45, -0.75, 0.45], q: [0.3, -0.5, -0.8], e: [-0.65, 0.1, -0.2], c: 0.9, i: 0.9, t: 0.1 },
    sl: 1, so: 0.5,
  },
  /** Points to the left of the screen. */
  pointL: {
    z: 1.12, cx: -0.4, ry: -0.22, lid: 0.16, pupil: 0.7, gx: -0.9, lz: 0.05,
    L: { p: [-2.12, 0.92, 0.8], f: [-1, 0.12, 0.25], q: [0.05, -1, 0.1], e: [0, -0.4, 0.1], c: 1, i: 0, t: 0.35 },
    R: { p: [1.5, -0.36, 0.86], f: [-0.85, -0.3, 0.5], q: [-0.5, 0, -0.8], e: [0.9, 0.1, -0.2], c: 0.9, i: 0.9, t: 0.2 },
    anim: (s, t) => { s.L.p[0] += Math.sin(t * 5) * 0.06; },
  },
  pointR: {
    z: 1.12, cx: 0.4, ry: 0.5, lid: 0.16, pupil: 0.7, gx: 0.9, lz: -0.05,
    R: { p: [2.12, 0.92, 0.8], f: [1, 0.12, 0.25], q: [-0.05, -1, 0.1], e: [0, -0.4, 0.1], c: 1, i: 0, t: 0.35 },
    anim: (s, t) => { s.R.p[0] += Math.sin(t * 5) * 0.06; },
  },
  pointD: {
    ry: 0.3, lid: 0.3, pupil: 0.66, gy: -0.8, lx: 0.1,
    R: { p: [1.86, 0.12, 1.06], f: [0.1, -1, 0.35], q: [0, -0.3, -1], e: [0.7, 0.35, 0], c: 1, i: 0, t: 0.3 },
    anim: (s, t) => { s.R.p[1] += Math.sin(t * 5) * 0.07; },
  },
  pointU: {
    ry: 0.3, lid: 0.02, pupil: 0.8, gy: 0.9, lx: -0.08,
    R: { p: [1.9, 1.75, 0.6], f: [0.12, 1, 0.1], q: [0, 0, 1], e: [0.5, -0.4, 0], c: 1, i: 0, t: 0.3 },
    anim: (s, t) => { s.R.p[1] += Math.sin(t * 5) * 0.06; },
  },
  think: {
    ry: 0.24, lid: 0.42, tilt: 0.16, pupil: 0.42, gx: 0.45, gy: 0.75, lz: 0.05,
    R: { p: [1.3, 0.52, 1.42], f: [-0.5, 0.8, 0.1], q: [0.1, 0, -1], e: [0.9, -0.9, 0.3], c: 1, i: 0.2, t: 0.5 },
    L: { p: [-0.3, -0.02, 1.44], f: [1, 0.1, 0.1], q: [0, 0, -1], e: [-1, -0.5, 0.5], c: 0.8, i: 0.8, t: 0.2 },
    anim: (s, t) => { s.lz += Math.sin(t * 1.6) * 0.03; },
  },
  cheer: {
    z: 1.12, ry: 0.3, lid: 0, low: 0.36, pupil: 0.95, tilt: 0,
    L: { p: [-1.92, 1.7, 0.4], f: [-0.25, 1, 0.1], q: [0.15, 0, 1], e: [-0.6, -0.4, 0], c: 0.08, i: 0.05, t: 0.75 },
    R: { p: [1.92, 1.7, 0.4], f: [0.25, 1, 0.1], q: [-0.15, 0, 1], e: [0.6, -0.4, 0], c: 0.08, i: 0.05, t: 0.75 },
    anim: (s, t) => {
      const k = (t * 1.75) % 1;
      const up = Math.max(0, Math.sin(k * Math.PI * 1.35));
      s.y += up * 0.55; s.sq += k > 0.76 ? -0.12 * Math.sin(((k - 0.76) / 0.24) * Math.PI) : 0.05 * up;
      s.fl[1] += up * 0.34; s.fr[1] += up * 0.34; s.pl += up * 0.5; s.pr += up * 0.5;
      s.L.p[1] += Math.sin(t * 11) * 0.08; s.R.p[1] += Math.cos(t * 11) * 0.08;
    },
  },
  /** Fists on hips. The boss. */
  proud: {
    ry: 0.34, lid: 0.36, tilt: -0.1, pupil: 0.5, lx: -0.05,
    L: { p: [-1.3, 0.12, 0.66], f: [0.75, -0.45, 0.35], q: [0.3, -0.4, -0.85], e: [-1.35, 0.1, -0.2], c: 0.95, i: 0.95, t: 0.1 },
    R: { p: [1.3, 0.12, 0.8], f: [-0.75, -0.45, 0.35], q: [-0.3, -0.4, -0.85], e: [1.35, 0.1, -0.2], c: 0.95, i: 0.95, t: 0.1 },
  },
  /** Leans in over an edge: only the top half shows. */
  peek: {
    ry: 0.12, lid: 0.06, low: 0.04, pupil: 0.85, lx: 0.06,
    L: { p: [-1.1, 0.3, 1.36], f: [0.05, 0.5, 0.9], q: [0, -1, 0.4], e: [-0.8, -0.3, 0], c: 0.55, i: 0.55, t: 0.3 },
    R: { p: [1.1, 0.3, 1.4], f: [-0.05, 0.5, 0.9], q: [0, -1, 0.4], e: [0.8, -0.3, 0], c: 0.55, i: 0.55, t: 0.3 },
  },
  sit: {
    y: -0.72, ry: 0.32, lid: 0.26, pupil: 0.6, low: 0.06,
    L: { p: [-1.42, 0.02, 0.9], f: [0.15, -0.8, 0.55], q: [0.2, -0.7, -0.7], e: [-0.75, 0.1, -0.2], c: 0.55, i: 0.55, t: 0.35 },
    R: { p: [1.42, 0.02, 0.95], f: [-0.15, -0.8, 0.55], q: [-0.2, -0.7, -0.7], e: [0.75, 0.1, -0.2], c: 0.55, i: 0.55, t: 0.35 },
    fl: [-0.58, 0.05, 1.32], fr: [0.62, 0.05, 1.28], tl: -0.1, tr: 0.16, pl: -0.22, pr: -0.22,
    anim: (s, t) => { s.pl += Math.sin(t * 2.4) * 0.16; s.pr += Math.sin(t * 2.4 + 1.3) * 0.16; },
  },
  walk: {
    ry: 0.95, lid: 0.18, pupil: 0.62, lx: 0.06,
    L: { p: [-1.62, -0.2, 0.4], f: [0.05, -1, 0.2], q: [1, 0, 0.1], e: [-0.4, 0, -0.5], c: 0.85, i: 0.85, t: 0.2 },
    R: { p: [1.62, -0.2, 0.4], f: [-0.05, -1, 0.2], q: [-1, 0, 0.1], e: [0.4, 0, -0.5], c: 0.85, i: 0.85, t: 0.2 },
    fl: [-0.44, 0, 0], fr: [0.44, 0, 0], tl: 0, tr: 0,
    anim: (s, t) => {
      const a = t * 9;
      const step = (foot, pitch, ph) => { s[foot][2] += Math.sin(a + ph) * 0.62; s[foot][1] += Math.max(0, Math.cos(a + ph)) * 0.34; s[pitch] += Math.cos(a + ph) * 0.42; };
      step('fl', 'pl', 0); step('fr', 'pr', Math.PI);
      s.L.p[2] -= Math.sin(a) * 0.62; s.R.p[2] += Math.sin(a) * 0.62;
      s.y += Math.abs(Math.cos(a)) * 0.12; s.lz += Math.sin(a) * 0.045;
    },
  },
  /** Walking toward you. For the trip down the story line. */
  stroll: {
    ry: 0.22, lid: 0.1, low: 0.08, pupil: 0.7, gy: -0.35, lx: 0.05,
    L: { p: [-1.66, -0.2, 0.4], f: [0.05, -1, 0.2], q: [1, 0, 0.1], e: [-0.45, 0, -0.3], c: 0.85, i: 0.85, t: 0.2 },
    R: { p: [1.66, -0.2, 0.4], f: [-0.05, -1, 0.2], q: [-1, 0, 0.1], e: [0.45, 0, -0.3], c: 0.85, i: 0.85, t: 0.2 },
    fl: [-0.46, 0, 0], fr: [0.46, 0, 0], tl: 0, tr: 0,
    anim: (s, t) => {
      const a = t * 9;
      const step = (foot, pitch, ph) => { s[foot][2] += Math.sin(a + ph) * 0.55; s[foot][1] += Math.max(0, Math.cos(a + ph)) * 0.42; s[pitch] += Math.cos(a + ph) * 0.42; };
      step('fl', 'pl', 0); step('fr', 'pr', Math.PI);
      s.L.p[2] -= Math.sin(a) * 0.55; s.R.p[2] += Math.sin(a) * 0.55; s.L.p[1] += Math.max(0, -Math.sin(a)) * 0.24; s.R.p[1] += Math.max(0, Math.sin(a)) * 0.24;
      s.y += Math.abs(Math.cos(a)) * 0.14; s.lz += Math.sin(a) * 0.07;
    },
  },
  /** Both palms up toward something beside or under Cue. */
  present: {
    z: 1.14, ry: 0.2, lid: 0.14, low: 0.1, pupil: 0.74,
    L: { p: [-1.98, 0.24, 0.96], f: [-0.75, 0.1, 0.65], q: [0, 1, 0.12], e: [-0.2, -0.6, 0], c: 0.14, i: 0.1, t: 0.75 },
    R: { p: [1.98, 0.24, 0.96], f: [0.75, 0.1, 0.65], q: [0, 1, 0.12], e: [0.2, -0.6, 0], c: 0.14, i: 0.1, t: 0.75 },
    anim: (s, t) => { s.L.p[1] += Math.sin(t * 2.2) * 0.05; s.R.p[1] += Math.sin(t * 2.2) * 0.05; },
  },
  /** On the phone. */
  call: {
    ry: 0.3, lid: 0.16, low: 0.1, pupil: 0.7, lz: -0.05,
    R: { p: [1.72, 1.12, 0.92], f: [0.35, 0.9, 0.05], q: [0.15, 0, -1], e: [0.7, -0.7, 0], c: 1, i: 1, t: 1 },
  },
  sleep: {
    lid: 1, low: 0.1, lx: 0.14, lz: 0.05, pupil: 0.3,
    R: { p: [1.86, -0.45, 0.4], f: [-0.2, -1, 0.25], q: [-0.75, 0.1, 0.7], e: [0.55, 0.1, -0.1], c: 0.6, i: 0.6, t: 0.3 },
    L: { p: [-1.86, -0.45, 0.4], f: [0.2, -1, 0.25], q: [0.75, 0.1, 0.7], e: [-0.55, 0.1, -0.1], c: 0.6, i: 0.6, t: 0.3 },
  },
};

const clone = (v) => (Array.isArray(v) ? v.slice() : v && typeof v === 'object' ? { ...v, p: v.p.slice(), f: v.f.slice(), q: v.q.slice(), e: v.e.slice() } : v);
/** A full pose: the rest pose with this one's changes on top. */
export function pose(name) {
  const over = POSES[name] || POSES.thumbs;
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
export const FAST = new Set(KEYS.map((k, i) => (['lid', 'low', 'tilt', 'gx', 'gy', 'pupil', 'so', 'sl'].includes(k[0]) ? i : -1)));
