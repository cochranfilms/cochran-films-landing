/** The two logos in the film, the plain one and the good one, and everything flat they are printed on. */
import { paint } from '../scenes/kit.js';

export const TEAL = '#12a5a0'; export const DEEP = '#0b6f6c'; export const FOAM = '#fff3dc'; export const BEAN = '#33200f'; export const PEACH = '#ff8557'; export const GOLD = '#ffb200'; export const INK = '#14110c';

/* ——— Perk's mark: a to-go cup that looks at you. Drawn in a square of 100. ——— */
export const CUP = 'M24.6 36 H75.4 L69.2 86.2 Q68.6 91 63.8 91 H36.2 Q31.4 91 30.8 86.2 Z';
export const LID = 'M22 27 H78 Q82 27 82 31 V33 Q82 37 78 37 H22 Q18 37 18 33 V31 Q18 27 22 27 Z M29.5 18.5 H70.5 Q73 18.5 73.6 21 L75 27 H25 L26.4 21 Q27 18.5 29.5 18.5 Z';
export const CURL = 'M49 17 C41 13 42 6.5 48.5 5 C56 3.4 61 7.8 57.6 11.6 C55 14.4 50.8 12.2 52.6 9.6';
export const SMILE = 'M39 68.5 Q50 80 61 68.5';
/** @param {CanvasRenderingContext2D} g */
export function mark(g, x, y, s, { cup = TEAL, lid = BEAN, eye = FOAM, line = BEAN, curl = lid } = {}) {
  g.save(); g.translate(x, y); g.scale(s / 100, s / 100);
  g.strokeStyle = curl; g.lineWidth = 5.2; g.lineCap = 'round'; g.stroke(new Path2D(CURL));
  g.fillStyle = cup; g.fill(new Path2D(CUP)); g.fillStyle = lid; g.fill(new Path2D(LID));
  for (const X of [40.5, 59.5]) { g.fillStyle = eye; g.beginPath(); g.ellipse(X, 54, 7.6, 9.4, 0, 0, 7); g.fill(); g.fillStyle = line; g.beginPath(); g.ellipse(X + 0.9, 54.6, 4.1, 5.4, 0, 0, 7); g.fill(); g.fillStyle = eye; g.beginPath(); g.ellipse(X + 2.4, 52.2, 1.4, 1.7, 0, 0, 7); g.fill(); }
  g.strokeStyle = eye; g.lineWidth = 4; g.stroke(new Path2D(SMILE));
  g.restore();
}
/** The same mark for the page, with every part by itself so it can move. */
export const markSvg = ({ cup = TEAL, lid = BEAN, eye = FOAM, line = BEAN, curl = lid } = {}) => `<svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block;overflow:visible"><path class="curl" d="${CURL}" fill="none" stroke="${curl}" stroke-width="5.2" stroke-linecap="round"/><path class="cup" d="${CUP}" fill="${cup}"/><path class="lid" d="${LID}" fill="${lid}"/>${[40.5, 59.5].map((x) => `<g class="eye" style="transform-origin:${x}px 54px"><ellipse cx="${x}" cy="54" rx="7.6" ry="9.4" fill="${eye}"/><g class="pupil"><ellipse cx="${x + 0.9}" cy="54.6" rx="4.1" ry="5.4" fill="${line}"/><ellipse cx="${x + 2.4}" cy="52.2" rx="1.4" ry="1.7" fill="${eye}"/></g></g>`).join('')}<path class="smile" d="${SMILE}" fill="none" stroke="${eye}" stroke-width="4" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/></svg>`;

/** The mark and the name next to each other, on nothing. For things in 3D. */
export const lockup = (name = BEAN, look = {}) => paint(1180, 420, (g) => { mark(g, 10, 12, 396, look); g.fillStyle = name; g.font = '800 330px Poppins'; g.letterSpacing = '-19px'; g.textBaseline = 'alphabetic'; g.fillText('perk', 420, 318); });
export const LOCK = 1180 / 420;
export const badge = (look = {}) => paint(512, 512, (g) => mark(g, 6, 6, 500, look));
/** On a round sticker, so it can go on anything. */
export const sticker = () => paint(512, 512, (g) => { g.fillStyle = FOAM; g.beginPath(); g.arc(256, 256, 252, 0, 7); g.fill(); mark(g, 70, 58, 372); });

/* ——— The plain ones. Nothing wrong with them. Nothing else either. ——— */
/** Little line drawings, in a square of 100. */
const DULL = {
  'Coffee Shop': 'M24 40 H68 V66 Q68 80 54 80 H38 Q24 80 24 66 Z M68 48 H74 Q82 48 82 56 Q82 64 74 64 H68 M36 32 Q32 26 36 20 M46 32 Q42 26 46 20 M56 32 Q52 26 56 20 M18 87 H74',
  'The Gym': 'M22 38 V62 M32 32 V68 M68 32 V68 M78 38 V62 M32 50 H68 M16 45 V55 M84 45 V55',
  Bakery: 'M30 54 H70 L64 82 H36 Z M26 54 Q22 40 36 40 Q38 24 52 26 Q64 26 64 40 Q78 40 74 54 Z M44 54 L46 82 M56 54 L54 82',
  'Flower Shop': 'M50 58 V86 M50 74 Q62 72 64 62 M50 80 Q38 78 36 68 M50 50 m-8 0 a8 8 0 1 0 16 0 a8 8 0 1 0 -16 0 M50 42 Q42 28 50 20 Q58 28 50 42 M58 50 Q72 42 80 50 Q72 58 58 50 M42 50 Q28 42 20 50 Q28 58 42 50',
  'Car Wash': 'M18 66 V54 L28 50 L36 36 H64 L72 50 L82 54 V66 Z M34 66 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M66 66 m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0 M28 50 H72 M34 26 V20 M50 26 V18 M66 26 V20',
  Realty: 'M18 50 L50 22 L82 50 M27 44 V80 H73 V44 M43 80 V60 H57 V80',
  'Hair Salon': 'M30 28 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M30 72 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0 M37 34 L80 68 M37 66 L80 32',
  Plumbing: 'M66 22 Q54 24 54 36 L56 42 L26 72 Q22 78 26 82 Q30 84 34 80 L64 50 Q76 54 82 44 L80 34 L70 40 L64 34 L72 26 Z',
  Pizza: 'M50 84 L20 30 Q50 14 80 30 Z M26 40 Q50 28 74 40 M44 48 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M58 54 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M50 68 m-3 0 a3 3 0 1 0 6 0 a3 3 0 1 0 -6 0',
  'Auto Repair': 'M50 50 m-13 0 a13 13 0 1 0 26 0 a13 13 0 1 0 -26 0 M50 24 V37 M50 63 V76 M24 50 H37 M63 50 H76 M32 32 L41 41 M59 59 L68 68 M68 32 L59 41 M41 59 L32 68',
  Dental: 'M50 32 Q38 22 28 32 Q22 42 30 56 Q34 66 36 80 Q42 86 45 70 Q50 58 55 70 Q58 86 64 80 Q66 66 70 56 Q78 42 72 32 Q62 22 50 32 Z',
  'Tax Service': 'M30 20 H70 V82 H30 Z M37 28 H63 V38 H37 Z M39 48 H43 M49 48 H53 M59 48 H63 M39 58 H43 M49 58 H53 M59 58 H63 M39 68 H43 M49 68 H53 M59 68 H63',
  'Pet Care': 'M50 54 Q64 56 66 68 Q66 80 50 76 Q34 80 34 68 Q36 56 50 54 M30 46 m-6 0 a6 8 0 1 0 12 0 a6 8 0 1 0 -12 0 M70 46 m-6 0 a6 8 0 1 0 12 0 a6 8 0 1 0 -12 0 M42 32 m-6 0 a6 8 0 1 0 12 0 a6 8 0 1 0 -12 0 M58 32 m-6 0 a6 8 0 1 0 12 0 a6 8 0 1 0 -12 0',
  Landscaping: 'M50 84 V46 M50 20 Q72 28 66 48 Q58 60 50 60 Q42 60 34 48 Q28 28 50 20 M50 70 L62 60 M50 64 L40 54 M26 84 H74',
};
export const DULLS = Object.keys(DULL);
export const MUG = DULL['Coffee Shop'];
/** One plain card. */
export const card = (name, size = 1) => paint(1020 * size, 700 * size, (g) => {
  g.scale(size, size); g.fillStyle = '#f4f2ed'; g.fillRect(0, 0, 1020, 700);
  g.save(); g.translate(300, 60); g.scale(4.2, 4.2); g.strokeStyle = '#77736c'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(new Path2D(DULL[name])); g.restore();
  g.fillStyle = '#5a5751'; g.font = '92px "Liberation Sans", Arial, sans-serif'; g.textAlign = 'center'; g.fillText(name, 510, 598);
});
