/**
 * 6225 Waterton Way, built from its two plans. Feet, on the plan's grid, with 0 the main floor. The family room is two steps
 * down and the garage slab is two feet down, because that is what the photos show. Heights of the roof, eaves and windows were
 * measured from the drone photo and the front photo.
 */
import { ShapeUtils, Vector2 } from 'three';
import { clamp } from '../mark.js';
import { BAYS, ONE, ROOMS, TWO } from './plan.js';
import { UP } from './poses.js';
import { Build } from './rise.js';
import { PAGE } from './sheets.js';

/** When each part goes up, on the shot's own clock from 0 to 1. */
export const WHEN = { one: 0.06, two: 0.25, lift: [0.4, 0.57], roof: 0.57, side: 0.62, stone: 0.64, done: 0.8 };
export const KEYS = Object.keys(ROOMS);
const GROUND = -2; // the garage slab, and the paper
const DEN = -1.21; // the family room
const TOP = 8.1;
const INK = 0x15120f; const CARD = 0xf3eee4; const TRIM = 0xf7f5f0; const BROWN = 0x43352b; const DOOR = 0x54433a; const SIDE = 0xffffff;

/** Bottom and top of an opening, from its own floor. */
function span(floor, w) {
  const [k, a, b, c] = w;
  if (w.length > 5 && !(floor === 2 && a < -12 && b > 32)) return [w[5], w[6]];
  if (floor === 1) {
    if (k === 'n') return a > 0 ? [1, 5.6] : [1.9, 6.7];
    if (k === 'g') return [GROUND, 5];
    if (k === 'o') return a > 10 ? [DEN, 5.9] : [0, 7.2];
    if (k === 'h') return [3.87, 7.2];
    const den = a > -0.2 && b < 18;
    return den ? [DEN, 5.6] : [0, 6.75];
  }
  if (k === 'n') { if (b > 37) return [1.9, 6.82]; if (b > 32) return [1.52, 6.39]; if (b > 28) return [2.37, 7.29]; return [1.68, 6.64]; }
  return [0, c - a > 0 ? 6.7 : 6.7];
}
/** The second floor under the long roof over the garage: the walls stop where the slope is. */
const slope = (z) => 23.47 - 0.705 * (z - 17.9);
const under = (x, z) => {
  const dormer = x > 5.8 && x < 13.2 && z > 27.4;
  if (dormer) return 7.3;
  if (z > 29.4 && x < -3.5) return 7.5;
  return x > -0.6 && z > 25.4 ? Math.min(TOP, slope(z) - UP - 0.75) : TOP;
};
const sweep = (x, z) => clamp((z + 6) / 44) * 0.6 + clamp((x + 27) / 51) * 0.4;

function rooms(floor) {
  const b = new Build();
  const walls = floor === 1 ? ONE : TWO;
  const start = floor === 1 ? WHEN.one : WHEN.two;
  const wide = floor === 1 ? 0.11 : 0.09;
  const foot = floor === 1 ? GROUND : 0;
  const tall = TOP + 0.1 - foot;
  const when = (x, z) => ({ at: start + wide * sweep(x, z), dur: 0.1, foot: foot + 0.07, tall });
  walls.forEach((w) => {
    const [k, a, z0, c, z1] = w;
    const now = when((a + c) / 2, (z0 + z1) / 2);
    const flat = c - a > z1 - z0;
    // The closets beside the window over the garage stay under the long slope, right up to its side walls
    const top = floor === 1 ? TOP : flat && z0 > 27 && z1 < 33 && a > -1 ? (x, z) => Math.min(TOP, slope(z) - UP - 0.75) : under;
    if (k === 'w' || k === 'b') {
      b.set({ tone: CARD, ...now });
      // Long walls under the slope are cut where it starts, so their tops follow it
      if (floor === 2 && !flat && z0 < 25.4 && z1 > 25.6 && a > -0.6) { b.block(a, foot - 0.2, z0, c, top, 25.45, { cap: INK }); b.block(a, foot - 0.2, 25.45, c, top, z1, { cap: INK }); } else b.block(a, foot - 0.2, z0, c, top, z1, { cap: INK });
      return;
    }
    const [lo, hi] = span(floor, w);
    if (lo > foot + 0.05 && 'nh'.includes(k)) { b.set({ tone: CARD, ...now }); b.block(a, foot, z0, c, lo, z1, { cap: k === 'h' ? CARD : TRIM }); }
    // The piece over a door slides across from one side as the walls get to it
    b.set({ tone: CARD, ...now, base: hi, slide: flat ? [-(c - a), 0] : [0, -(z1 - z0)] });
    b.block(a, hi, z0, c, top, z1, { cap: INK, under: true });
  });
  // Bay windows: five posts, a sill and a header, on the real angles
  if (floor === 1) BAYS.forEach(([P, t]) => {
    const pts = P[0][1] > 0 ? P : [...P].reverse();
    const mid = [pts.reduce((s, p) => s + p[0], 0) / 4, pts.reduce((s, p) => s + p[1], 0) / 4];
    const now = when(...mid);
    for (let i = 0; i < 3; i += 1) {
      const line = along(pts[i], pts[i + 1]);
      b.set({ tone: CARD, ...now });
      line.bar(b, 0, line.long, GROUND, 1.6, -t, 0, TRIM);
      line.bar(b, 0, 0.32, 1.6, TOP, -t, 0, INK); line.bar(b, line.long - 0.32, line.long, 1.6, TOP, -t, 0, INK);
      b.set({ tone: CARD, ...now, base: 6.7 });
      line.bar(b, 0.32, line.long - 0.32, 6.7, TOP, -t, 0, INK, true);
    }
  });
  fittings(b, floor, when);
  return b;
}
/** What is built in: counters, tubs, hearths and stairs, in the same white card. */
function fittings(b, floor, when) {
  const put = (x0, y0, z0, x1, y1, z1, tone = CARD) => { b.set({ tone, ...when((x0 + x1) / 2, (z0 + z1) / 2) }); b.now.at += 0.03; if (y0 > (floor === 1 ? GROUND : 0) + 0.3) b.now.base = y0; b.block(x0, y0, z0, x1, y1, z1, { cap: tone, under: y0 > 1 }); };
  const hearth = (x0, x1, z0, y, h) => { put(x0, y, z0, x0 + 1.5, TOP, -0.07); put(x1 - 1.5, y, z0, x1, TOP, -0.07); put(x0 + 1.5, y + 2.9, z0, x1 - 1.5, TOP, -0.07); put(x0 + 1.5, y, z0, x1 - 1.5, y + 2.9, z0 + 0.3, 0x2a2522); put(x0 - 0.5, y, 0.02, x1 + 0.5, y + h, 1.8); };
  if (floor === 1) {
    put(-13.84, 0, 3.53, -9.78, 2.95, 5.8); put(-9.78, 0, 2.42, -3.91, 2.95, 5.8); put(-7.9, 0, 9.02, -5.36, 2.95, 14.95);
    put(-13.84, 0, 9.18, -11.84, 2.95, 13.5); put(-13.84, 0, 13.5, -11.62, 3.05, 16.06, 0xd9d3c8); put(-13.84, 0, 16.06, -11.84, 2.95, 17.6); put(-13.84, 4.45, 9.18, -12.72, 7.5, 17.6);
    put(-0.13, DEN - 0.4, 3.93, 1.05, -0.55, 13.84); // the steps down
    put(-16.1, 0, 24.9, -13.31, 0.25, 25.02); put(-11, 0, 21, -7.72, 2.8, 22.95); put(-12.75, 0, 20.9, -11.35, 1.4, 22.5); put(-12.85, 0, 22.3, -11.25, 2.6, 22.95);
    hearth(6.32, 11.91, -1.93, DEN, 0.5);
    for (let i = 0; i < 12; i += 1) { const y = 0.7 * (i + 1); const z = 25.04 - i * 0.6; put(-3.86, i < 6 ? 0 : y - 0.6, z - 0.62, -0.47, y, z); }
    for (let i = 0; i < 13; i += 1) { const y = DEN + 0.72 * (i + 1); const z = 3.1 + i * 0.72; put(19.23, i < 8 ? DEN - 0.4 : y - 0.6, z, 23.15, Math.min(TOP, y), z + 0.74); }
    put(-13.64, GROUND, 33.62, -6.25, -0.35, 38.3, 0xd8d3c9); put(-12.4, GROUND, 38.3, -7.4, -1.15, 39.5, 0xd8d3c9);
  } else {
    put(-13.62, 0, -5.4, -9.53, 1.8, -0.44); put(-8.06, 0, -5.45, -5.4, 2.8, -3.49); put(-2.9, 0, -5.45, -0.32, 2.8, -3.49); put(-5.4, 2.35, -5.45, -2.9, 2.8, -3.49);
    put(-8.55, 0, 8.3, -5.94, 2.8, 10.2); put(-2.86, 0, 8.3, -0.32, 1.6, 13.1); put(-2.35, 0, 5.6, -0.95, 1.4, 7.2); put(-2.45, 0, 7.1, -0.85, 2.6, 7.95); put(-4.95, 0, 8.95, -3.5, 1.4, 10.6); put(-5, 0, 8.3, -3.45, 2.6, 9);
    hearth(6.42, 11.94, -2, 0, 0.45);
  }
}

/** Working along a wall instead of along the grid: u along it, y up, d out of it. */
function along(p, q) {
  const dx = q[0] - p[0]; const dz = q[1] - p[1]; const long = Math.hypot(dx, dz); const t = [dx / long, dz / long]; const n = [-t[1], t[0]];
  const at = (u, y, d) => [p[0] + t[0] * u + n[0] * d, y, p[1] + t[1] * u + n[1] * d];
  return {
    long, t, n, at,
    bar(b, u0, u1, y0, y1, d0, d1, cap, below = false) {
      const A = (u, y, d) => at(u, y, d);
      b.face([A(u0, y0, d1), A(u1, y0, d1), A(u1, y1, d1), A(u0, y1, d1)]);
      b.face([A(u1, y0, d0), A(u0, y0, d0), A(u0, y1, d0), A(u1, y1, d0)]);
      b.face([A(u1, y0, d1), A(u1, y0, d0), A(u1, y1, d0), A(u1, y1, d1)]);
      b.face([A(u0, y0, d0), A(u0, y0, d1), A(u0, y1, d1), A(u0, y1, d0)]);
      b.face([A(u0, y1, d1), A(u1, y1, d1), A(u1, y1, d0), A(u0, y1, d0)], { tone: cap });
      if (below) b.face([A(u0, y0, d0), A(u1, y0, d0), A(u1, y0, d1), A(u0, y0, d1)]);
    },
  };
}
const inside = (shape, x, z) => { let hit = false; for (let i = 0, j = shape.length - 1; i < shape.length; j = i, i += 1) { const [a, b] = shape[i]; const [c, d] = shape[j]; if (b > z !== d > z && x < ((c - a) * (z - b)) / (d - b) + a) hit = !hit; } return hit; };
export const roomAt = (floor, x, z) => KEYS.findIndex((k) => ROOMS[k].floor === floor && inside(ROOMS[k].shape, x, z));

/* ——— The outside, wall by wall, going around with the outside on the left hand. top: a height, or the outline of a gable. ——— */
const W = -26.68; const E1 = 19.36; const E2 = 23.62; const N1 = -0.6; const N2 = -5.99;
/** @type {any[][]} */
const SIDES = [
  // floor, from, to, stone?, top above its own floor (or a list of [how far along, top])
  [1, [W, 0.4], [W, 29.47]], [1, [W, 29.47], [-24.95, 29.47], 1], [1, [-16.57, 29.47], [-15.17, 29.47], 1], [1, [-15.17, 29.47], [-15.17, 33.6], 1], [1, [-15.17, 33.6], [-3.73, 33.6], 1], [1, [-3.73, 33.6], [-3.73, 29.34], 1],
  [1, [-3.73, 29.34], [-0.47, 29.34]], [1, [-0.47, 29.34], [-0.47, 38.26]], [1, [-0.47, 38.26], [E1, 38.26], 1, 8.45], [1, [E1, 38.26], [E1, 17.96]], [1, [E1, 17.96], [E2, 17.96]], [1, [E2, 17.96], [E2, N1]],
  [1, [E2, N1], [12.4, N1]], [1, [12.4, N1], [12.4, -2.46]], [1, [12.4, -2.46], [5.8, -2.46]], [1, [5.8, -2.46], [5.8, N1]], [1, [5.8, N1], [-0.13, N1]], [1, [-0.13, N1], [-0.13, N2]], [1, [-0.13, N2], [-1.13, N2]], [1, [-9.65, N2], [-14.3, N2]], [1, [-14.3, N2], [-14.3, 0.4]], [1, [-14.3, 0.4], [W, 0.4]],
  [2, [W, 0.4], [W, 29.47]], [2, [W, 29.47], [-15.17, 29.47], 1], [2, [-15.17, 29.47], [-15.17, 33.6], 1, 7.5], [2, [-15.17, 33.6], [-3.73, 33.6], 1, [[0, 7.6], [5.72, 12.8], [11.44, 7.6]]], [2, [-3.73, 33.6], [-3.73, 29.34], 1, 7.5], [2, [-3.73, 29.34], [1.1, 29.34]],
  [2, [E1, 38.26], [E1, 17.96], 0, [[0, -0.1], [20.3, 13.9]]], [2, [E1, 17.96], [E2, 17.96], 0, 13.9], [2, [E2, 17.96], [E2, N1], 0, [[0, 13.9], [18.56, 8.0]]], [2, [E2, N1], [12.4, N1], 0, 8], [2, [12.4, N1], [12.4, -2.46], 0, 9], [2, [12.4, -2.46], [5.8, -2.46], 0, 9], [2, [5.8, -2.46], [5.8, N1], 0, 9], [2, [5.8, N1], [0.12, N1], 0, 8],
  [2, [0.12, N1], [0.12, N2], 0, 8.4], [2, [0.12, N2], [-14.3, N2], 0, [[0, 8.4], [7.62, 13.9], [14.42, 8.4]]], [2, [-14.3, N2], [-14.3, 0.4], 0, 8.4], [2, [-14.3, 0.4], [W, 0.4], 0, 8],
  // The window that sticks out over the garage
  [2, [5.88, 38.06], [13.15, 38.06], 1, [[0, 7.3], [3.62, 10.7], [7.27, 7.3]]], [2, [5.88, 27.8], [5.88, 38.06], 0, 7.3], [2, [13.15, 38.06], [13.15, 27.8], 0, 7.3],
];
function openings(floor, line, p, q) {
  const flat = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]);
  return (floor === 1 ? ONE : TWO).filter((w) => 'nfgd'.includes(w[0]) && (w[3] - w[1] > w[4] - w[2]) === flat).map((w) => {
    const c = flat ? (w[2] + w[4]) / 2 : (w[1] + w[3]) / 2;
    if (Math.abs(c - (flat ? p[1] : p[0])) > 0.62) return null;
    const a = (flat ? w[1] - p[0] : w[2] - p[1]) * (flat ? line.t[0] : line.t[1]); const b = (flat ? w[3] - p[0] : w[4] - p[1]) * (flat ? line.t[0] : line.t[1]);
    const u0 = Math.min(a, b); const u1 = Math.max(a, b);
    if (u0 < -0.05 || u1 > line.long + 0.05) return null;
    const [y0, y1] = span(floor, w);
    return { k: w[0], u0, u1, y0, y1 };
  }).filter(Boolean);
}
/** The outside of one floor: { siding, stone, card, glass } */
function outside(floor) {
  const siding = new Build(); const rock = new Build(); const card = new Build(); const glass = new Build();
  const up = floor === 2 ? UP : 0;
  const low = floor === 1 ? GROUND : -0.9;
  /** @type {any[]} */
  const list = SIDES.filter((s) => s[0] === floor).map(([, p, q, st, top]) => ({ p, q, st, top }));
  if (floor === 1) BAYS.forEach(([P]) => { const pts = P[0][1] > 0 ? P : [...P].reverse(); for (let i = 0; i < 3; i += 1) list.push({ p: pts[i], q: pts[i + 1], st: P[0][1] > 0 ? 1 : 0, top: 8.2, bay: true }); });
  const kind = {
    side: { tone: SIDE, at: WHEN.side, dur: 0.12, foot: low, tall: 26, uv: 1 }, laid: { tone: 0xffffff, at: WHEN.stone, dur: 0.15, foot: -4 - up, tall: 29, uv: 16 }, trim: { tone: TRIM, at: WHEN.side + 0.05, dur: 0.11, foot: low, tall: 26 },
  };
  list.forEach(({ p, q, st, top = floor === 1 ? 8.2 : TOP, bay }) => {
    const line = along(p, q);
    const holes = bay ? [{ k: 'n', u0: 0.32, u1: line.long - 0.32, y0: 1.6, y1: 6.7 }] : openings(floor, line, p, q);
    const edge = Array.isArray(top) ? top : [[0, top], [line.long, top]];
    const shape = [[0, low], [line.long, low], ...[...edge].reverse()].map(([u, y]) => new Vector2(u, y));
    const cut = holes.map((h) => [[h.u0, h.y0], [h.u0, h.y1], [h.u1, h.y1], [h.u1, h.y0]].map(([u, y]) => new Vector2(u, Math.max(y, low + 0.001))));
    const all = [shape, ...cut].flat();
    const out = 0.09;
    const b = st ? rock : siding;
    b.set(st ? kind.laid : kind.side);
    const P = []; const U = [];
    const seed = st ? p[0] * 0.37 + p[1] * 0.73 : 0;
    ShapeUtils.triangulateShape(shape, cut).forEach((t) => {
      const [i, j, k] = t; const area = (all[j].x - all[i].x) * (all[k].y - all[i].y) - (all[k].x - all[i].x) * (all[j].y - all[i].y);
      (area > 0 ? t : [i, k, j]).forEach((v) => { P.push(...line.at(all[v].x, all[v].y, out)); U.push(st ? (all[v].x + seed) / 16 : all[v].x, st ? (all[v].y + up) / 16 : (all[v].y + up) / 0.42); });
    });
    b.tris(P, [line.n[0], 0, line.n[1]], U);
    holes.forEach((h) => { card.set(kind.trim); fill(card, glass, line, h, { st, floor, room: roomAt(floor, ...mid(line, h, -2.2)), out, kind: kind.trim }); });
    // Corner boards on the siding
    if (!st) { card.set({ ...kind.trim }); const y1 = Array.isArray(top) ? null : top; if (y1) { line.bar(card, 0, 0.3, low, y1, 0, out + 0.05, TRIM); line.bar(card, line.long - 0.3, line.long, low, y1, 0, out + 0.05, TRIM); } }
  });
  if (floor === 2) arch(card, glass, along([-15.17, 33.6], [-3.73, 33.6]), kind.trim);
  return { siding, rock, card, glass };
}
const mid = (line, h, d) => { const [x, , z] = line.at((h.u0 + h.u1) / 2, 0, d); return [x, z]; };
/** What goes in an opening: a window with its grids, the front door, or a garage door. */
function fill(card, glass, line, { k, u0, u1, y0, y1 }, { st, floor, room, out, kind }) {
  const tone = st ? BROWN : TRIM; const w = u1 - u0; const h = y1 - y0;
  const bar = (a, b, c, d, e, f, t = tone) => { card.set({ ...kind, tone: t }); line.bar(card, a, b, c, d, e, f, t, true); };
  const pane = (a, b, c, d, z) => { glass.set({ ...kind, tone: 0xffc67a }); const A = (u, y) => line.at(u, y, z); glass.face([A(a, c), A(b, c), A(b, d), A(a, d)], { uvs: [[Math.max(0, room), 0], [Math.max(0, room), 0], [Math.max(0, room), 1], [Math.max(0, room), 1]] }); };
  const edge = 0.2;
  if (k === 'g') {
    bar(u0, u1, y0, y1, -0.3, -0.2, DOOR);
    for (let r = 0; r < 4; r += 1) for (let c = 0; c < 4; c += 1) { const a = u0 + 0.28 + (c * (w - 0.4)) / 4; const b = a + (w - 0.4) / 4 - 0.2; const t = y0 + 0.2 + (r * (h - 0.25)) / 4; const d = t + (h - 0.25) / 4 - 0.24; if (r === 3) { bar(a, b, t, d, -0.2, -0.16, 0x33291f); pane(a + 0.08, b - 0.08, t + 0.08, d - 0.08, -0.15); } else { bar(a, b, t, d, -0.2, -0.13, 0x62503f); } }
    bar(u0 - 0.16, u0, y0, y1, 0, out + 0.08); bar(u1, u1 + 0.16, y0, y1, 0, out + 0.08); bar(u0 - 0.16, u1 + 0.16, y1, y1 + 0.22, 0, out + 0.08);
    return;
  }
  if (k === 'f' || k === 'd') {
    bar(u0, u1, y0, y1, -0.3, -0.18, k === 'f' ? DOOR : 0xe9e6df);
    for (let r = 0; r < 3; r += 1) for (let c = 0; c < 2; c += 1) { const a = u0 + 0.35 + c * (w / 2 - 0.12); const t = y0 + [0.4, 2.5, 5.1][r]; bar(a, a + w / 2 - 0.55, t, t + [1.8, 2.3, 1][r], -0.18, -0.12, k === 'f' ? 0x65523f : 0xf5f2ec); }
    bar(u0 - 0.2, u0, y0, y1, 0, out + 0.1); bar(u1, u1 + 0.2, y0, y1, 0, out + 0.1); bar(u0 - 0.2, u1 + 0.2, y1, y1 + 0.24, 0, out + 0.1);
    return;
  }
  pane(u0, u1, y0, y1, -0.14);
  bar(u0 - 0.04, u0 + edge, y0, y1, -0.14, out + 0.08); bar(u1 - edge, u1 + 0.04, y0, y1, -0.14, out + 0.08); bar(u0 - 0.1, u1 + 0.1, y1 - edge, y1 + 0.06, -0.14, out + 0.1); bar(u0 - 0.16, u1 + 0.16, y0 - 0.12, y0 + edge * 0.8, -0.14, out + 0.2);
  // One sash, two or three side by side, as each really is
  const units = Math.max(1, Math.round(w / 3)); const step = w / units;
  for (let i = 1; i < units; i += 1) bar(u0 + i * step - 0.12, u0 + i * step + 0.12, y0, y1, -0.14, out + 0.06);
  if (h > 3.4) for (let i = 0; i < units; i += 1) {
    const a = u0 + i * step + 0.14; const b = a + step - 0.28; const m = (y0 + y1) / 2;
    if (step > 1.7) bar(a, b, m - 0.09, m + 0.09, -0.14, 0.02);
    const thin = (p, q, r, s) => bar(p, q, r, s, -0.14, -0.08, 0xf3efe6);
    if (step > 1.7) { [1, 2].forEach((c) => thin(a + ((b - a) * c) / 3 - 0.03, a + ((b - a) * c) / 3 + 0.03, y0 + 0.15, y1 - 0.15)); [0.25, 0.75].forEach((r) => thin(a, b, y0 + h * r - 0.03, y0 + h * r + 0.03)); } else [0.25, 0.5, 0.75].forEach((r) => thin(a, b, y0 + h * r - 0.03, y0 + h * r + 0.03));
  }
}
/** The half round window over the front door. */
function arch(card, glass, line, kind) {
  const u = 5.84; const r = 1.42; const y = 6.42; const n = 14; const d = 0.12;
  const at = (a, k, z) => line.at(u - Math.cos(a) * k, y + Math.sin(a) * k, z);
  const room = KEYS.indexOf('middle');
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI; const b = ((i + 1) / n) * Math.PI;
    glass.set({ ...kind, tone: 0xffc67a }).face([line.at(u, y, d), at(b, r, d), at(a, r, d)], { uvs: [[room, 0], [room, 1], [room, 1]] });
    card.set({ ...kind, tone: BROWN }).face([at(a, r - 0.06, 0.2), at(b, r - 0.06, 0.2), at(b, r + 0.2, 0.2), at(a, r + 0.2, 0.2)]).face([at(a, r + 0.2, 0.2), at(b, r + 0.2, 0.2), at(b, r + 0.2, 0), at(a, r + 0.2, 0)]);
  }
  [0.25, 0.5, 0.75].forEach((k) => { const a = k * Math.PI; const s = 0.035; card.set({ ...kind, tone: 0xf3efe6 }).face([line.at(u - Math.cos(a - 1.57) * s, y - Math.sin(1.57 - a) * s, d + 0.03), line.at(u + Math.cos(a - 1.57) * s, y + Math.sin(1.57 - a) * s, d + 0.03), at(a - s / r, r, d + 0.03), at(a + s / r, r, d + 0.03)]); });
}

/* ——— The roof. Each piece is flat, in the place the drone photo says it is. ——— */
/** @type {[number, number[][]][]} */
const ROOF = [
  // The big hip over the left half
  [0, [[W - 0.92, 17.16, 30.47], [1.3, 17.16, 30.47], [-11.7, 26.6, 14.43], [-15.35, 26.6, 14.43]]], [0, [[W - 0.92, 17.16, -0.9], [W - 0.92, 17.16, 30.47], [-15.35, 26.6, 14.43]]], [0, [[1.3, 17.16, -0.9], [W - 0.92, 17.16, -0.9], [-15.35, 26.6, 14.43], [-11.7, 26.6, 14.43]]], [0, [[1.3, 17.16, 30.47], [1.3, 17.16, -0.9], [-11.7, 26.6, 14.43]]],
  // The long one over the family room and down to the garage
  [1, [[-1.27, 19.03, 24.2], [-1.27, 8.41, 39.26], [20.15, 8.41, 39.26], [20.15, 23.47, 17.9], [-8, 23.47, 17.9]]], [1, [[24.4, 17.24, -1.5], [-6, 17.24, -1.5], [-8, 23.47, 17.9], [24.4, 23.47, 17.9]]],
  // The back wing
  [2, [[-15.1, 17.2, -6.9], [-15.1, 17.2, -0.6], [-7.5, 23.41, 9.6], [-7.5, 23.41, -6.9]]], [2, [[0.9, 17.2, -1.4], [0.9, 17.2, -6.9], [-7.5, 23.41, -6.9], [-7.5, 23.41, 17.5]]],
  // The front gable
  [3, [[-15.95, 16.54, 30.2], [-15.95, 16.54, 34.6], [-9.45, 22.37, 34.6], [-9.45, 22.37, 21.4]]], [3, [[-2.95, 16.54, 34.6], [-2.95, 16.54, 30.2], [-9.45, 22.37, 21.4], [-9.45, 22.37, 34.6]]],
  // The window over the garage
  [4, [[5.2, 16.5, 27.4], [5.2, 16.5, 39], [9.52, 20.44, 39], [9.52, 20.44, 22]]], [4, [[13.85, 16.5, 39], [13.85, 16.5, 27.4], [9.52, 20.44, 22], [9.52, 20.44, 39]]],
];
function roof() {
  const top = new Build(); const trim = new Build();
  const fall = (i) => ({ at: WHEN.roof + i * 0.021, dur: 0.1 });
  ROOF.forEach(([i, P], n) => {
    const at = { ...fall(i), at: fall(i).at + (n % 2) * 0.006 };
    top.set({ tone: 0xffffff, ...at, uv: 8 }).face(P);
    trim.set({ tone: 0xf4f2ed, ...at });
    const low = P.map(([x, y, z]) => [x, y - 0.55, z]);
    trim.face([...low].reverse());
    P.forEach((p, k) => { const j = (k + 1) % P.length; trim.face([low[k], low[j], P[j], p]); });
  });
  // Chimney, in siding, with a dark cap
  trim.set({ tone: 0xe8ebef, ...fall(5) }).block(5.8, 17, -2.55, 12.4, 25, -0.2, { cap: 0x4a4744 });
  trim.set({ tone: 0x3d3a38, ...fall(5) }).block(5.6, 25, -2.75, 12.6, 25.35, 0, { under: true }); trim.block(8, 25.35, -2, 10.2, 26.1, -0.8);
  return { top, trim };
}
/** The two little roofs over the bay windows go with the first floor, so they stay when the second floor lifts. */
function eaves() {
  const top = new Build(); const trim = new Build();
  BAYS.forEach(([P], i) => {
    const front = P[0][1] > 0; const pts = front ? P : [...P].reverse(); const wall = front ? 29.52 : -6.05; const s = front ? 1 : -1;
    const c = [(pts[0][0] + pts[3][0]) / 2, wall];
    const far = pts.map(([x, z], k) => (k === 0 || k === 3 ? [x + (x > c[0] ? 0.75 : -0.75), wall] : [x + (x > c[0] ? 0.42 : -0.42), z + s * 0.75]));
    const near = pts.map(([x], k) => [k === 1 || k === 2 ? x : x + (x > c[0] ? -0.9 : 0.9), wall]);
    const now = { at: WHEN.roof + 0.1 + i * 0.02, dur: 0.1 };
    for (let k = 0; k < 3; k += 1) {
      const a = [far[k][0], 7.85, far[k][1]]; const b = [far[k + 1][0], 7.85, far[k + 1][1]]; const d = [near[k + 1][0], 9.9, near[k + 1][1]]; const e = [near[k][0], 9.9, near[k][1]];
      top.set({ tone: 0xffffff, ...now, uv: 8 }).face([a, b, d, e]);
      trim.set({ tone: 0xf4f2ed, ...now }).face([[a[0], 7.45, a[2]], [b[0], 7.45, b[2]], b, a]);
    }
    trim.set({ tone: 0xf4f2ed, ...now }).face([...far].reverse().map(([x, z]) => [x, 7.45, z]));
  });
  return { top, trim };
}

/* ——— Floors and ceilings ——— */
const page = (floor, x, z) => { const [l, t, w, h] = PAGE[floor]; return [(x - l) / w, 1 - (z - t) / h]; };
function floors() {
  const one = new Build(); const two = new Build(); const lid = new Build(); const edge = new Build();
  const flat = (b, floor, P, y, now) => { b.set({ tone: 0xffffff, ...now }).face([...P].reverse().map(([x, z]) => [x, y, z]), { uvs: [...P].reverse().map(([x, z]) => page(floor, x, z)) }); };
  const up = (x, z) => ({ at: WHEN.one + 0.04 + 0.11 * sweep(x, z), dur: 0.1 });
  const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
  /** @type {[number[][], number][]} */
  const slabs = [[rect(-26.45, 0.6, -14, 29.2), 0], [rect(-14, -5.75, -0.3, 29.2), 0], [rect(-14.95, 29.2, -3.95, 33.4), 0], [[[-24.95, 29.2], [-16.57, 29.2], [-18.63, 31.15], [-22.75, 31.15]], 0], [[[-9.65, -5.75], [-7.85, -7.55], [-2.86, -7.55], [-1.13, -5.75]], 0], [rect(-0.3, -0.35, 23.4, 17.75), DEN]];
  slabs.forEach(([P, y]) => {
    const c = [P.reduce((s, p) => s + p[0], 0) / P.length, P.reduce((s, p) => s + p[1], 0) / P.length];
    flat(one, 1, P, y, up(...c));
    lid.set({ tone: 0xe9e3d8 }).face(P.map(([x, z]) => [x, TOP - 0.06, z]));
  });
  // The second floor is one board, with the two stairwells cut out of it
  const rim = [[-26.42, 0.36], [-26.42, 29.39], [-15.03, 29.39], [-15.03, 33.45], [-3.58, 33.45], [-3.58, 29.39], [-0.3, 29.39], [-0.3, 31.94], [5.88, 31.94], [5.88, 38.06], [13.15, 38.06], [13.15, 32.12], [19.45, 32.12], [19.45, 17.88], [23.64, 17.88], [23.64, -0.55], [12.42, -0.55], [12.42, -2.48], [5.94, -2.48], [5.94, -0.55], [0.12, -0.55], [0.12, -5.94], [-14, -5.94], [-14, 0.36]];
  const wells = [rect(-3.7, 17.52, -0.3, 23.55), rect(19.33, 3.1, 23.21, 13.1)];
  const V = (P) => P.map(([x, z]) => new Vector2(x, z));
  const all = [...rim, ...wells.flat()];
  const P = []; const U = []; const D = [];
  ShapeUtils.triangulateShape(V(rim), wells.map(V)).forEach((t) => {
    const [i, j, k] = t; const area = (all[j][0] - all[i][0]) * (all[k][1] - all[i][1]) - (all[k][0] - all[i][0]) * (all[j][1] - all[i][1]);
    (area < 0 ? t : [i, k, j]).forEach((v) => { P.push(all[v][0], 0, all[v][1]); U.push(...page(2, ...all[v])); });
    (area > 0 ? t : [i, k, j]).forEach((v) => D.push(all[v][0], -0.9, all[v][1]));
  });
  two.set({ tone: 0xffffff }).tris(P, [0, 1, 0], U);
  edge.set({ tone: 0xe6dfd2 }).tris(D, [0, -1, 0], D.filter((_, i) => i % 3 < 2));
  [rim, ...wells].forEach((R, w) => R.forEach((p, i) => { const q = R[(i + 1) % R.length]; const A = [[p[0], -0.9, p[1]], [q[0], -0.9, q[1]], [q[0], 0, q[1]], [p[0], 0, p[1]]]; edge.face(w ? A.reverse() : A); }));
  // Ceilings, which only show from inside: the main bedroom has the vault that is in its photo
  const vault = new Build();
  vault.set({ tone: 0xe9e3d8 });
  [[-26, 0.79, -14, 12.42], [-26, 12.42, -0.3, 28.91], [-14.55, 28.91, -4.06, 32.97], [-13.64, -5.45, -0.3, 12.42], [19.33, -0.12, 23.21, 17.39], [0, 17.1, 19.03, 27.45], [6.36, 27.45, 12.67, 37.58]].forEach((r) => vault.face(rect(.../** @type {[number, number, number, number]} */ (r)).map(([x, z]) => [x, z > 27.4 && r[0] > 0 ? 7.28 : TOP - 0.06, z])));
  const low = 7.7; const ridge = 10.84;
  vault.face([[0, low, -0.12], [19.03, low, -0.12], [19.03, ridge, 8.53], [0, ridge, 8.53]]); vault.face([[0, ridge, 8.53], [19.03, ridge, 8.53], [19.03, TOP, 17.1], [0, TOP, 17.1]]);
  vault.set({ tone: CARD }); vault.face([[0.01, TOP - 0.4, 17.1], [0.01, low - 0.4, -0.12], [0.01, low, -0.12], [0.01, ridge, 8.53], [0.01, TOP, 17.1]]); vault.face([[19.02, low - 0.4, -0.12], [19.02, TOP - 0.4, 17.1], [19.02, TOP, 17.1], [19.02, ridge, 8.53], [19.02, low, -0.12]]);
  return { one, two, lid, edge, vault };
}

/** Every shape in the house, a few at a time so the page never waits on it. */
export async function house(breath) {
  const g = {};
  g.wall1 = rooms(1).done(); await breath();
  g.wall2 = rooms(2).done(); await breath();
  const o1 = outside(1); ['siding', 'rock', 'card', 'glass'].forEach((k) => { g[`${k}1`] = o1[k].done(); }); await breath();
  const o2 = outside(2); ['siding', 'rock', 'card', 'glass'].forEach((k) => { g[`${k}2`] = o2[k].done(); }); await breath();
  const f = floors(); g.floor1 = f.one.done(); g.floor2 = f.two.done(); g.lid = f.lid.done(); g.edge = f.edge.done(); g.vault = f.vault.done(); await breath();
  const r = roof(); g.roof = r.top.done(); g.fascia = r.trim.done();
  const e = eaves(); g.eave = e.top.done(); g.drip = e.trim.done();
  return g;
}
