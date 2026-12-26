/** Everything on the drafting table that is drawn: the two plans, and the stone, shingles, siding and walnut. */
import { FONT, paint } from '../kit.js';
import { dice } from '../mark.js';
import { BAYS, ONE, ROOMS, TWO } from './plan.js';

/** The page each plan was printed on, in feet, on the plan's own grid: left, top, wide, tall. */
export const PAGE = { 1: [-41.45, -11.44, 79.84, 59.88], 2: [-37.76, -7.27, 72.73, 54.55] };
/** Which way each door on the plan opens, in the order the doors come: which end the hinge is on, and which side. */
const SWING = { 1: ['1-', '1-', '0+', '0-', '1+', '0+', '0-', '0+', '0-', '1-', '1-'], 2: ['0+', '1+', '0+', '0+', '1-', '0-', '1-', '0-', '1-', '0+', '1+', '1+', '1-', '0+', '0-'] };
const LINES = {
  // Counters, stairs, hearths, tubs: x0, z0, x1, z1
  1: [[-13.84, 3.53, -9.78, 5.8], [-9.78, 2.42, -3.91, 5.8], [-7.9, 9.02, -5.36, 14.95], [-13.84, 9.18, -11.84, 17.5], [-13.84, 13.5, -11.6, 16.06], [5.84, 0.03, 12.27, 1.8], [-0.07, 3.64, 1.07, 13.8], [-16.1, 21.9, -13.31, 25.02], [-11, 21, -7.72, 22.95], [-8.5, 3.6, -6.5, 5.1], [0.07, -10.05, 14.97, -0.6], [-13.64, 33.6, -6.25, 38.32], [-16.1, 13.31, -15.3, 17.63], [21.8, 9.18, 23.15, 17.5], [-5.3, 29.34, -4.19, 33.13]],
  2: [[-13.62, -5.4, -9.53, -0.42], [-13.62, -0.12, -10.6, 2.85], [-8.06, -5.45, -0.3, -3.49], [-8.57, 8.3, -5.94, 10.2], [-2.86, 8.3, -0.3, 13.13], [6.38, 0.03, 12.44, 1.97], [-13.64, 6.9, -3.33, 8], [0, 30.3, 5.88, 31.39], [13.15, 30.6, 19.03, 31.64], [-26, 13.7, -20.06, 14.61], [-26, 14.91, -18.18, 15.9], [-1.6, 23.94, -0.3, 28.91], [-8.85, 10.42, -13.64, 11.5]],
};
const ROUND = { 1: [[-11.66, 1.93, 0.98, 0.98], [-12.05, 21.4, 0.62, 0.95], [-7.9, 4.35, 0.45, 0.45], [-7.05, 4.35, 0.45, 0.45], [-9.3, 21.9, 0.7, 0.5]], 2: [[-12.3, -2.85, 1.15, 2.05], [-6.6, -4.4, 0.75, 0.6], [-2.05, -4.4, 0.75, 0.6], [-1.65, 6.4, 0.62, 0.95], [-4.25, 9.35, 0.62, 0.95], [-7.25, 9.2, 0.7, 0.55], [-1.58, 10.7, 0.95, 2]] };
const STAIRS = { 1: [[-3.86, 20.69, -0.47, 25.04, 5], [19.23, 3.1, 23.15, 8.85, 7]], 2: [[-3.7, 17.52, -0.3, 23.58, 7], [19.33, 3.1, 23.21, 13.2, 13]] };

/** One plan, drawn again from the tracing, so it stays sharp with the camera right on top of it. */
export function sheet(floor, width) {
  const [left, top, wide, tall] = PAGE[floor];
  const walls = floor === 1 ? ONE : TWO;
  const next = dice(floor * 7);
  return paint(width, Math.round((width * tall) / wide), (g, w, h) => {
    const s = w / wide;
    g.fillStyle = '#f6f2e9';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i += 1) { g.fillStyle = `rgba(${next() > 0.5 ? '120,100,70' : '255,255,255'},${0.02 + next() * 0.04})`; g.fillRect(next() * w, next() * h, 1 + next() * 9, 1); }
    g.setTransform(s, 0, 0, s, -left * s, -top * s);
    g.strokeStyle = 'rgba(34,31,27,.72)';
    g.lineWidth = 0.075;
    g.beginPath();
    LINES[floor].forEach(([a, b, c, d]) => g.rect(a, b, c - a, d - b));
    STAIRS[floor].forEach(([a, b, c, d, n]) => { for (let i = 0; i <= n; i += 1) { const z = b + ((d - b) * i) / n; g.moveTo(a, z); g.lineTo(c, z); } });
    g.stroke();
    ROUND[floor].forEach(([x, z, rx, rz]) => { g.beginPath(); g.ellipse(x, z, rx, rz, 0, 0, 7); g.stroke(); });
    if (floor === 1) { g.beginPath(); [[-16.1, 21.9, -13.31, 25.02]].forEach(([a, b, c, d]) => { g.moveTo(a, b); g.lineTo(c, d); g.moveTo(c, b); g.lineTo(a, d); }); [[-12.7, 14.1], [-12.7, 15.4], [-11.95, 14.1], [-11.95, 15.4]].forEach(([x, z]) => { g.moveTo(x + 0.42, z); g.arc(x, z, 0.42, 0, 7); }); g.stroke(); }
    // Windows and doors
    let n = 0;
    walls.forEach(([k, a, b, c, d]) => {
      const flat = c - a > d - b;
      if (k === 'n' || k === 'g') {
        g.beginPath(); g.rect(a, b, c - a, d - b);
        if (flat) { g.moveTo(a, (b + d) / 2); g.lineTo(c, (b + d) / 2); } else { g.moveTo((a + c) / 2, b); g.lineTo((a + c) / 2, d); }
        g.stroke();
      }
      if (!'dDf'.includes(k)) return;
      const [end, side] = SWING[floor][n];
      n += 1;
      const dir = side === '+' ? 1 : -1;
      const leaf = (from, size, to) => { // hinge at `from`, the leaf standing open, and its quarter circle
        const base = flat ? (dir > 0 ? d : b) : dir > 0 ? c : a;
        g.beginPath();
        if (flat) { g.moveTo(from, base); g.lineTo(from, base + dir * size); const t0 = dir > 0 ? Math.PI / 2 : -Math.PI / 2; const t1 = to > 0 ? 0 : Math.PI; g.arc(from, base, size, t0, t1, (dir > 0) === (to > 0)); } else { g.moveTo(base, from); g.lineTo(base + dir * size, from); const t0 = dir > 0 ? 0 : Math.PI; const t1 = to > 0 ? Math.PI / 2 : -Math.PI / 2; g.arc(base, from, size, t0, t1, (dir > 0) !== (to > 0)); }
        g.stroke();
      };
      const lo = flat ? a : b; const hi = flat ? c : d;
      if (k === 'D') { leaf(lo, (hi - lo) / 2, 1); leaf(hi, (hi - lo) / 2, -1); } else if (end === '0') leaf(lo, hi - lo, 1); else leaf(hi, hi - lo, -1);
    });
    if (floor === 1) BAYS.forEach(([p]) => { g.beginPath(); p.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); });
    // The names and sizes, exactly as printed
    g.fillStyle = '#1d1a16';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    const words = (t, x, z, size, weight = 500) => { g.save(); g.translate(x, z); g.scale(0.05, 0.05); g.font = `${weight} ${size * 20}px Inter, Arial, sans-serif`; g.fillText(t, 0, 0); g.restore(); };
    Object.entries(ROOMS).forEach(([key, r]) => {
      if (r.floor !== floor) return;
      const [x, z] = r.at;
      const small = r.shape.length === 4 && Math.min(r.shape[1][0] - r.shape[0][0], r.shape[2][1] - r.shape[1][1]) < 4.8 && key !== 'hall';
      const size = small ? 0.66 : 0.86;
      if (key === 'kitchen' || key === 'toilet') { g.save(); g.translate(key === 'kitchen' ? -9.9 : x, key === 'kitchen' ? 12 : z); g.rotate(-Math.PI / 2); words(r.name.toUpperCase(), 0, -0.6 * size, size); words(r.size, 0, 0.62 * size, size); g.restore(); return; }
      words(r.name.toUpperCase(), x, z - 0.62 * size, size);
      words(r.size, x, z + 0.62 * size, size);
    });
    const cx = left + wide * 0.5; const y = top + tall;
    words('TOTAL: 2855 sq. ft', cx, y - 5.6, 0.95, 700);
    words('FLOOR 1: 1285 sq. ft, FLOOR 2: 1570 sq. ft', cx, y - 4.4, 0.8);
    words('EXCLUDED AREAS: GARAGE: 371 sq. ft, PATIO: 128 sq. ft, PORCH: 35 sq. ft, FIREPLACE: 26 sq. ft, WALLS: 204 sq. ft', cx, y - 3.35, 0.62);
    words('FLOOR PLAN CREATED BY CUBICASA APP. MEASUREMENTS DEEMED HIGHLY RELIABLE BUT NOT GUARANTEED.', cx, y - 2.1, 0.5);
    words(`6225 WATERTON WAY, FLOOR ${floor}`, left + 9.4, top + 1.9, 0.72, 700);
    g.setTransform(1, 0, 0, 1, 0, 0);
  });
}

/** Where the walls darken the floor beside them. Soft, and small on purpose. */
export function corners(floor, width = 256) {
  const [left, top, wide, tall] = PAGE[floor];
  return paint(width, Math.round((width * tall) / wide), (g, w, h) => {
    const s = w / wide;
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    [[2.4, 0.3], [1.1, 0.35], [0.4, 0.4]].forEach(([blur, a]) => {
      g.filter = `blur(${(blur * s).toFixed(1)}px)`;
      g.fillStyle = `rgba(0,0,0,${a})`;
      (floor === 1 ? ONE : TWO).forEach(([k, a0, b0, a1, b1]) => { if ('wbhn'.includes(k)) g.fillRect((a0 - left) * s, (b0 - top) * s, Math.max(1.5, (a1 - a0) * s), Math.max(1.5, (b1 - b0) * s)); });
    });
    g.filter = 'none';
  }, { color: false });
}

/* The stone on the front, picked by eye from interior-01: tan, gray, rust, mauve, and pale mortar. 16 feet across. */
const STONE = ['#c9b5a3', '#bda797', '#d6c8b9', '#aaa7a5', '#989696', '#b3a4a3', '#a39293', '#b99a86', '#c6a68e', '#e0d8cc', '#85848a', '#b5b0ab', '#cdbdab', '#bfb3ab', '#a8a3a6'];
export function stone(width) {
  const next = dice(1977);
  const rocks = [];
  // Courses of uneven height, with a tall stone now and then that takes up two of them
  const rows = []; let y = 0;
  while (y < 16) { const h = Math.min(16 - y, 0.42 + next() * 0.4); rows.push([y, 16 - y - h < 0.3 ? 16 - y : h]); y += rows[rows.length - 1][1]; }
  const taken = rows.map(() => []);
  rows.forEach(([ry, rh], i) => {
    let x = 0;
    while (x < 15.99) {
      const skip = taken[i].find(([a, b]) => x >= a - 0.01 && x < b - 0.01);
      if (skip) { x = skip[1]; continue; }
      const stop = Math.min(16, ...taken[i].filter(([a]) => a > x).map(([a]) => a));
      let w = 0.55 + next() * next() * 1.9;
      if (stop - x - w < 0.4) w = stop - x;
      const two = i < rows.length - 1 && w < 1.3 && next() > 0.8;
      if (two) taken[i + 1].push([x, x + w]);
      rocks.push([x, ry, w, two ? rh + rows[i + 1][1] : rh, Math.floor(next() * STONE.length), next()]);
      x += w;
    }
  });
  const face = (g, w, bump) => {
    const s = w / 16;
    g.fillStyle = bump ? '#262626' : '#8f8981';
    g.fillRect(0, 0, w, w);
    rocks.forEach(([x, ry, rw, rh, c, k]) => {
      const m = 0.035 + k * 0.03;
      const X = (x + m) * s; const Y = (ry + m) * s; const A = (rw - m * 2) * s; const B = (rh - m * 2) * s;
      g.fillStyle = bump ? `rgb(${150 + k * 90},${150 + k * 90},${150 + k * 90})` : STONE[c];
      g.beginPath(); g.roundRect(X, Y, A, B, Math.min(A, B) * 0.16); g.fill();
      g.save(); g.clip();
      for (let i = 0; i < 9; i += 1) { g.fillStyle = `rgba(${next() > 0.52 ? '255,246,232' : '30,20,16'},${bump ? 0.12 : 0.05 + next() * 0.08})`; g.beginPath(); g.ellipse(X + next() * A, Y + next() * B, (0.1 + next() * 0.5) * s, (0.04 + next() * 0.12) * s, next() * 0.5, 0, 7); g.fill(); }
      if (!bump) { g.fillStyle = 'rgba(255,248,236,.14)'; g.fillRect(X, Y, A, Math.max(1, s * 0.05)); g.fillStyle = 'rgba(20,14,12,.22)'; g.fillRect(X, Y + B - Math.max(1, s * 0.05), A, s); }
      g.restore();
    });
  };
  return { map: paint(width, width, (g, w) => face(g, w, false), { repeat: [1, 1] }), bump: paint(width / 2, width / 2, (g, w) => face(g, w, true), { color: false, repeat: [1, 1] }) };
}
/** Slate gray shingles, 8 feet across. */
export function shingles(width) {
  const next = dice(88);
  return paint(width, width, (g, w) => {
    const s = w / 8; const rows = 18; const rh = 8 / rows;
    g.fillStyle = '#3f4448'; g.fillRect(0, 0, w, w);
    for (let r = 0; r < rows; r += 1) for (let i = -1; i < 9; i += 1) {
      const x = i + (r % 2) * 0.5 + (next() - 0.5) * 0.12; const v = 104 + next() * 34;
      g.fillStyle = `rgb(${v * 0.9},${v * 0.985},${v * 1.09})`; g.fillRect(x * s, r * rh * s, s + 1, rh * s + 1);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x * s, r * rh * s, Math.max(1, s * 0.03), rh * s);
    }
    for (let r = 0; r < rows; r += 1) { const y = (r + 1) * rh * s; const k = g.createLinearGradient(0, y - rh * s * 0.35, 0, y); k.addColorStop(0, 'rgba(0,0,0,0)'); k.addColorStop(1, 'rgba(0,0,0,.42)'); g.fillStyle = k; g.fillRect(0, y - rh * s * 0.35, w, rh * s * 0.35); }
    for (let i = 0; i < 9000; i += 1) { g.fillStyle = `rgba(${next() > 0.5 ? '255,255,255' : '0,0,0'},.07)`; g.fillRect(next() * w, next() * w, 1.5, 1.5); }
  }, { repeat: [1, 1] });
}
/** Lap siding: one board, 5 inches tall. */
export const siding = () => paint(8, 64, (g) => { const k = g.createLinearGradient(0, 0, 0, 64); k.addColorStop(0, '#f2f4f6'); k.addColorStop(0.8, '#dfe3e8'); k.addColorStop(0.9, '#c4c9d1'); k.addColorStop(0.95, '#7d828c'); k.addColorStop(1, '#a4a9b2'); g.fillStyle = k; g.fillRect(0, 0, 8, 64); }, { repeat: [1, 1] });
/** The table top. */
export function walnut(width) {
  const next = dice(5);
  return paint(width, width / 2, (g, w, h) => {
    const boards = 6;
    for (let b = 0; b < boards; b += 1) {
      const y = (b * h) / boards; const tone = 0.86 + next() * 0.26;
      g.fillStyle = `rgb(${66 * tone},${51 * tone},${39 * tone})`; g.fillRect(0, y, w, h / boards + 1);
      g.save(); g.beginPath(); g.rect(0, y, w, h / boards); g.clip();
      for (let i = 0; i < 90; i += 1) {
        const y0 = y + next() * (h / boards); const a = 0.05 + next() * 0.13; g.strokeStyle = next() > 0.35 ? `rgba(22,14,9,${a})` : `rgba(180,146,112,${a * 0.6})`; g.lineWidth = 0.6 + next() * 2.4;
        g.beginPath(); const p = next() * 9; const amp = 2 + next() * 6; for (let x = 0; x <= w; x += w / 24) { const yy = y0 + Math.sin(x * 0.006 + p) * amp + Math.sin(x * 0.017 + p * 2) * amp * 0.3; if (x) g.lineTo(x, yy); else g.moveTo(x, yy); } g.stroke();
      }
      g.restore();
      g.fillStyle = 'rgba(8,4,2,.5)'; g.fillRect(0, y, w, 1.5);
    }
  });
}
export { FONT };
