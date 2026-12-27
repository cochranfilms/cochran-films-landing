/** The page render.mjs opens. film.open(name) sets a shot up, and film.at(n) draws its frame n. */
import { CSS, el, gl } from './stage.js';
import { EXTRA, FILM } from './shots.js';

const w = /** @type {any} */ (window);
let shot = null; let last = -1;
w.film = {
  list: FILM.map(([name, long]) => [name, long]),
  async open(name) {
    el('style', '', CSS + EXTRA, document.head); document.body.append(gl.domElement);
    await Promise.all(['800 40px Poppins', '700 20px Inter', '800 20px Inter'].map((f) => document.fonts.load(f)));
    shot = await FILM.find((s) => s[0] === name)[2](); last = -1;
  },
  /** Goes on to frame n, one frame at a time, so everything that moves by itself gets there the same way. Only the last one is drawn. */
  async at(n, fps) { while (last < n) { last += 1; if (shot.live) await w.filmStep(1000 / fps, 0); else w.filmTick(1000 / fps); shot.at(last / fps, last ? 1 / fps : 0, last === n); } },
};
