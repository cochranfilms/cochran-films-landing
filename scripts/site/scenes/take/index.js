/**
 * The One Take. One camera, one path, from T-Pain's sofa to the Mayor's ball. Scrolling rolls the dolly.
 *
 * The stage is a sticky screen behind the sections. Each section with a data-shot is one shot, and they are cut together
 * the way one take movies are: something passes close enough to fill the frame, and the set changes behind it.
 * Only the shot on screen and the one it is heading for are ever in memory.
 *
 * To take a shot out: delete its line here, and the data-shot on its section. That section is then the page it always was.
 */
import { PerspectiveCamera, Scene } from 'three';
import { clamp, smooth } from '../mark.js';
import { finder } from './finder.js';
import { hands, lens, veil } from './gear.js';
import { jot, seen } from './log.js';
import { roll } from './roll.js';

/** id of the section, the set, what fills the frame on the way out of it, and how long that takes when it is not the usual. */
/** @type {[string, () => Promise<any>, string, number?][]} */
const SHOTS = [
  ['portfolio-iheart', () => import('./lights.js'), 'foam'],
  ['portfolio-production', () => import('./block.js'), 'blade'],
  ['portfolio-shawnta', () => import('./doors.js'), 'lid'],
  ['portfolio-realestate', () => import('./house.js'), 'aerial', 1.15],
  ['portfolio-web', () => import('./drivein.js'), 'sweep'],
  ['portfolio-civic', () => import('./ball.js'), 'gold'],
];
/** In screens: how far ahead of a section its shot has already taken over, and how long each cut is. */
const LEAD = 0.55;
const CUT = 0.5;

export default async function take({ el, canvas, picture, env, renderer, phone, wake, breath, rest }) {
  const stage = /** @type {HTMLElement} */ (el.querySelector('.cx-take__stage'));
  const dim = /** @type {HTMLElement} */ (stage.querySelector('.cx-take__dim'));
  const shade = /** @type {HTMLElement} */ (stage.querySelector('.cx-take__shade'));
  const root = document.documentElement;
  /** @type {{ id: string, load: () => Promise<any>, out: string, el: HTMLElement, length: number, set: any, state: string, from: number, beats: number[] }[]} */
  const shots = SHOTS.map(([id, load, out, length = CUT]) => ({ id, load, out, length, el: /** @type {HTMLElement} */ (el.querySelector(`#${id}[data-shot]`)), set: null, state: '', from: 0, beats: [0, 1, 2, 3, 4] })).filter((s) => s.el);
  const cut = veil();
  const vf = finder(stage);
  stage.insertBefore(canvas, stage.firstChild);
  let W = 1; let H = 1; let V = 1;
  /** Where the camera is, in px into the take. It follows the page with a little weight. */
  let at = NaN;
  let speed = 0;
  let heading = 1;
  let cover = 1; // how much of the cut is held shut because the next set is still being built
  let jump = 0;
  let glide = false; // falling in from the hero: slower than a scroll
  let gone = false;
  let now = -1;
  const dark = { scene: new Scene(), camera: new PerspectiveCamera(37, 1, 0.1, 10) };
  cut.into(dark.scene);

  const hand = hands(el, { wake, grab: (x, y) => shots[now]?.set?.grab?.(x, y) || '', tap: (x, y, e) => { const s = shots[now]; if (s && s.set && !(cut.mat.uniforms.on.value > 0.4)) s.set.tap?.(x, y, e); } });

  /** Beats into px from the top of the section, and back. */
  const px = (s, b) => { const i = Math.min(3, Math.max(0, Math.floor(b))); return s.beats[i] + (s.beats[i + 1] - s.beats[i]) * (b - i); };
  const beatOf = (s, x) => { for (let i = 0; i < 4; i += 1) if (x < s.beats[i + 1] || i === 3) return i + clamp((x - s.beats[i]) / Math.max(1, s.beats[i + 1] - s.beats[i])); return 4; };

  function measure() {
    const top = el.getBoundingClientRect().top;
    const kids = [...el.children].filter((k) => k !== stage);
    shots.forEach((s, i) => {
      const r = s.el.getBoundingClientRect();
      s.from = r.top - top;
      const after = kids[kids.indexOf(s.el) + 1];
      const end = after ? after.getBoundingClientRect().top - top : el.offsetHeight;
      const hold = s.el.querySelector('.cx-beat');
      const b2 = Math.max(V * 0.2, (hold ? hold.getBoundingClientRect().bottom - r.top : r.height) - V);
      const b4 = end - s.from - V * (after ? LEAD : 1.02);
      const b3 = Math.max(b2 + V * 0.05, b4 - V * s.length);
      s.beats = [-V * (i ? LEAD : 1), 0, b2, b3, Math.max(b3 + 1, b4)];
      s.set?.size?.(W, H, (b) => px(s, b) / V);
    });
  }

  /* ——— Building the sets, one at a time, while the last one is still on ——— */
  const line = [];
  let building = false;
  function want(i) { const s = shots[i]; if (s && !s.state) { s.state = 'asked'; line.push(s); build(); } }
  async function build() {
    if (building) return;
    building = true;
    while (line.length && !gone) {
      line.sort((a, b) => Number(b === shots[now]) - Number(a === shots[now]));
      const s = line.shift();
      s.state = 'building';
      try { await raise(s); } catch (e) { if (window.cxSoft) console.error(e); s.state = 'lost'; }
    }
    building = false;
  }
  async function raise(s) {
    const { default: make } = await s.load();
    if (gone) return;
    await breath();
    const set = await make({ el: s.el, stage, picture, env, renderer, phone, breath, rest, wake, hand, vf, beat: (b) => px(s, b) / V });
    const throwAway = () => { cut.out(set.scene); set.off(); s.state = ''; };
    if (gone) { throwAway(); return; }
    cut.into(set.scene);
    set.size(W, H, (b) => px(s, b) / V);
    set.pose(pack(s, px(s, 0)), 0, 0);
    let since = performance.now();
    for (const t of set.textures?.() || []) {
      if (performance.now() - since > 5) { await breath(); since = performance.now(); }
      if (gone) { throwAway(); return; }
      renderer.initTexture(t);
    }
    if (renderer.compileAsync) await Promise.race([renderer.compileAsync(set.scene, set.camera), new Promise((go) => { setTimeout(go, 3000); })]);
    if (gone) { throwAway(); return; }
    s.set = set;
    s.state = 'ready';
    keep();
    wake();
  }
  /** Keeps the shot on screen and the one being walked toward. The rest are struck. */
  function keep() {
    const s = shots[now];
    if (!s) return;
    const b = beatOf(s, at - s.from);
    const other = heading < 0 && b < 1.7 ? now - 1 : now + 1;
    want(now);
    if (s.state === 'ready') want(other);
    shots.forEach((o, i) => {
      if (i === now || i === other || !o.set) return;
      cut.out(o.set.scene);
      o.set.off();
      o.set = null;
      o.state = '';
    });
  }

  const pack = (s, x) => { const b = beatOf(s, x); return { x: x / V, b, enter: clamp(b), shot: clamp(b - 1), more: clamp(b - 2), exit: clamp(b - 3), W, H, V, hand }; };
  const find = (y) => { let i = 0; while (i < shots.length - 1 && y >= shots[i + 1].from + shots[i + 1].beats[0]) i += 1; return i; };
  /** While someone is watching a film, the camera holds still. */
  const playing = () => {
    for (const v of el.querySelectorAll('video, iframe')) {
      if (v instanceof HTMLVideoElement && (v.paused || v.ended)) continue;
      const r = v.getBoundingClientRect();
      if (r.bottom > 40 && r.top < innerHeight - 40) return true;
    }
    return false;
  };

  // He steps out while the take is on screen
  const eye = new IntersectionObserver((rows) => root.classList.toggle('cx-rolling-take', rows[rows.length - 1].intersectionRatio > 0.5), { threshold: [0, 0.5, 1] });
  eye.observe(stage);
  const unroll = roll(() => {
    scrollTo({ top: el.getBoundingClientRect().top + scrollY, behavior: 'instant' });
    if (!shots[now]) return;
    jump = 0; speed = 0; cover = 1; glide = true; at = shots[0].from - V * 0.98; now = 0; keep();
    wake();
  });

  const pressed = (e) => { seen.shutter = e.detail.b; };
  el.addEventListener('cx-shutter', pressed);
  const resize = new ResizeObserver(() => { if (H > 1) { measure(); wake(); } });
  shots.forEach((s) => resize.observe(s.el));

  const act = {
    get scene() { return shots[now]?.set?.scene || dark.scene; },
    get camera() { return shots[now]?.set?.camera || dark.camera; },
    get exposure() { return shots[now]?.set?.exposure || 1; },
    cap: phone ? 1.6 : 1.5,
    watch: stage,
    size(w, h) {
      W = w; H = h; V = innerHeight ? Math.max(h, 1) : h;
      cut.size(w, h);
      measure();
      act.stale = true;
    },
    tick(dt) {
      const y = -el.getBoundingClientRect().top;
      const hold = playing();
      vf.hold(hold);
      if (hold && !Number.isNaN(at)) return false;
      const goal = Math.max(-V, Math.min(el.offsetHeight - V, y));
      if (Number.isNaN(at)) { at = goal; now = find(at); keep(); }
      // A jump link lands on its shot behind a cut, instead of racing through every set on the way
      if (!jump && Math.abs(goal - at) > V * 1.9 && find(goal) !== now) { jump = 0.001; shots[now].set?.away?.(); }
      if (jump) {
        jump = Math.min(1, jump + dt / 0.16);
        if (jump >= 1) { at = goal; speed = 0; jump = 0; cover = 1; }
      } else if (glide) {
        at += (goal - at) * (1 - Math.exp(-dt * 1.8)) * (shots[now].state === 'ready' ? 1 : 0);
        if (Math.abs(goal - at) < 2 || Math.abs(goal - shots[0].from) > V * 0.3) { glide = false; speed = 0; }
      } else {
        const steps = Math.max(1, Math.round(dt / 0.008));
        for (let i = 0; i < steps && dt > 0; i += 1) { const h = dt / steps; speed += ((goal - at) * 190 - speed * 26) * h; at += speed * h; }
        if (Math.abs(goal - at) < 0.3 && Math.abs(speed) < 2) { at = goal; speed = 0; }
      }
      if (Math.abs(speed) > 12) heading = Math.sign(speed);
      const was = now;
      now = find(at);
      const s = shots[now];
      if (was !== now) { shots[was].set?.left?.(); hand.home(); shots[now].set?.fresh?.(); } // every shot starts out facing front
      if (was !== now || this.b === undefined) { keep(); shots.forEach((o, i) => o.el.classList.toggle('is-on', i === now)); }
      const p = pack(s, at - s.from);
      // Coming back the other way, the set before this one is built in time too
      if (Math.floor((this.b || 0) * 4) !== Math.floor(p.b * 4)) keep();
      this.b = p.b;
      const ready = s.state === 'ready';
      const goalCover = ready && !jump ? 0 : 1;
      const wasCover = cover;
      if (jump) cover = Math.max(cover, smooth(0, 1, jump));
      else cover += Math.max(-dt / 0.42, Math.min(dt / 0.16, goalCover - cover));
      let change = Math.abs(cover - wasCover) > 1e-4;
      // The cut itself: shut on the way out, open on the way in, the same picture on both sides
      const inn = now ? shots[now - 1].out : 'black';
      let kind = inn; let on = 0;
      if (p.exit > 0) { kind = s.out; on = s.set?.cutOut ? s.set.cutOut(p.exit) : smooth(0.55, 1, p.exit); }
      if (p.enter < 1) { kind = inn; on = s.set?.cutIn ? s.set.cutIn(p.enter) : 1 - smooth(0, 0.5, p.enter); }
      if (cover > on) { if (kind === 'aerial') kind = 'black'; on = Math.max(on, smooth(0, 1, cover)); }
      const spot = s.set?.cutAt?.(p) || [0, 0];
      if (kind !== 'aerial') change = cut.set(kind, on, spot[0], spot[1]) || change; else change = cut.set('black', 0) || change;
      const moved = hand.step(dt, !!s.set?.front, Math.abs(speed) > V * 0.05);
      if (ready) change = s.set.pose(p, dt, moved) || change;
      jot(dt, now, p.b, hand, speed / V, ready ? s.set : null);
      const cam = act.camera;
      vf.tick(dt, s.set?.mm || lens(cam.fov), `Shot ${now + 1} of ${shots.length}`, (act.b > 0.04 && act.b < 0.97) || (act.b > 2.04 && act.b < 3));
      const d = (0.66 * smooth(2, 2 + Math.min(0.5, (V * 0.55) / Math.max(1, s.beats[3] - s.beats[2])), p.b) * (1 - smooth(2.82, 3, p.b)) * (s.set?.calm ? 0 : 1)).toFixed(3); // the words that pass over it need a darker picture, when there are any
      if (d !== this.d) { this.d = d; dim.style.opacity = d; }
      const off = s.from - at;
      const words = ((1 - smooth(0.02, 0.42, off / V)) * (1 - smooth(0, 0.5, (-off - s.beats[2]) / V))).toFixed(3);
      if (words !== this.words) { this.words = words; shade.style.setProperty('--shade', words); }
      if (act.stale) { act.stale = false; change = true; }
      return change || at !== this.at || moved ? (this.at = at, true) : false;
    },
    stale: true, b: undefined, d: '', words: '', at: NaN,
    off() {
      gone = true;
      el.removeEventListener('cx-shutter', pressed);
      resize.disconnect();
      eye.disconnect();
      unroll();
      root.classList.remove('cx-rolling-take');
      hand.off();
      vf.off();
      shots.forEach((s) => { s.el.classList.remove('is-on'); if (s.set) { cut.out(s.set.scene); s.set.off(); s.set = null; } });
      cut.off();
      dim.style.opacity = '';
    },
  };
  // The first set is up before anyone sees the stage
  W = Math.max(1, stage.clientWidth); H = Math.max(1, stage.clientHeight); V = H;
  measure();
  at = Math.max(-V, Math.min(el.offsetHeight - V, -el.getBoundingClientRect().top));
  now = find(at);
  shots[now].state = 'building';
  await raise(shots[now]);
  shots.forEach((o, i) => o.el.classList.toggle('is-on', i === now));
  // For the tests: which shot, how far, and what is in memory
  if (window.cxSoft) window.cxTake = { get now() { return now; }, get b() { return act.b; }, get cover() { return cover; }, get kept() { return shots.filter((s) => s.set).map((s) => s.id); }, px: (i, b) => shots[i].from + px(shots[i], b), shots, vf };
  return act;
}
