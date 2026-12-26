/**
 * What the visitor did with the camera, in small numbers, about ten times a second. Never a picture, never sent anywhere, and
 * gone when the tab is closed: it lives in this file's memory and nowhere else. The film at the end is drawn again from it.
 */
import { clamp } from '../mark.js';

const MOST = 6000; // ten minutes of moves is plenty
/** shot, beat, hand x and y, lean x and y, speed in screens a second, and up to three numbers the set itself has to say */
/** @type {number[][]} */
export const rows = [];
export const seen = { shutter: NaN };
let since = 0;

export function jot(dt, shot, b, hand, speed, set) {
  since += dt; if (since < 0.1) return; since = 0;
  const own = set?.note?.() || [];
  const row = [shot, b, hand.x, hand.y, hand.lx, hand.ly, speed, own[0] ?? NaN, own[1] ?? NaN, own[2] ?? NaN];
  const last = rows[rows.length - 1];
  if (last && last.every((v, i) => Object.is(v, row[i]) || Math.abs(v - row[i]) < 1e-4)) return; // nothing moved
  rows.push(row); if (rows.length > MOST) rows.splice(0, 600);
}

/** The most eventful few seconds of a shot. pick: which numbers. Answers null when there was next to nothing to see. */
export function best(shot, [lo, hi], seconds, pick, least) {
  const mine = rows.filter((r) => r[0] === shot && r[1] >= lo && r[1] <= hi).map(pick).filter((v) => v.every(Number.isFinite));
  if (mine.length < 6) return null;
  const n = Math.min(mine.length, Math.round(seconds * 10)); const steps = mine.map((v, i) => (i ? v.reduce((s, x, k) => s + Math.abs(x - mine[i - 1][k]), 0) : 0));
  let sum = 0; let top = -1; let from = 0;
  steps.forEach((s, i) => { sum += s; if (i >= n) sum -= steps[i - n]; if (i >= n - 1 && sum > top) { top = sum; from = i - n + 1; } });
  if (top < least) return null;
  // A steady hand: every point is the average of the ones around it
  const cut = mine.slice(from, from + n); const soft = cut.map((_, i) => cut[0].map((_v, k) => { let a = 0; let w = 0; for (let j = -4; j <= 4; j += 1) { const q = Math.exp(-(j * j) / 7); a += cut[Math.min(n - 1, Math.max(0, i + j))][k] * q; w += q; } return a / w; }));
  /** @param {number} t from 0 to 1 */
  return (t) => { const x = clamp(t) * (n - 1); const i = Math.min(n - 2, Math.floor(x)); const f = x - i; const e = f * f * (3 - 2 * f); return soft[i].map((v, k) => v + (soft[i + 1][k] - v) * e); };
}

/** How they rolled through a shot: 0 to 1 against time, only ever forward, in their own rhythm. */
export function pace(shot, lo, hi) {
  let top = lo; const mine = rows.filter((r) => r[0] === shot && r[1] >= lo && r[1] <= hi).map((r) => (top = Math.max(top, r[1])));
  if (mine.length < 8 || top - mine[0] < (hi - lo) * 0.5) return (t) => t;
  return (t) => { const x = clamp(t) * (mine.length - 1); const i = Math.min(mine.length - 2, Math.floor(x)); const own = (mine[i] + (mine[i + 1] - mine[i]) * (x - i) - mine[0]) / (top - mine[0]); return t * 0.6 + own * 0.4; };
}

/** The room they stayed in the longest. */
export function room(shot) {
  const n = {}; rows.forEach((r) => { if (r[0] === shot && r[7] >= 0) n[r[7]] = (n[r[7]] || 0) + 1; });
  const k = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; return k === undefined ? -1 : Number(k);
}
