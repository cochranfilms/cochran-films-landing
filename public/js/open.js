/**
 * The opening film. Plays when someone arrives at the site or reloads (the line in <head> decides, see scripts/site/chrome.mjs).
 *
 * The screen is a dark lens. It opens, Flare drops in with the mane shut, unfolds it, looks around, finds you and takes
 * your picture. Then the whole lens flies to where it lives on the page, and the page opens up behind it through the
 * same blades. On a page without a lens it flies to the big Flare
 * there, or to Flare's corner.
 *
 * Every frame is worked out from the time that has passed, so a slow phone sees fewer frames, never a longer film.
 * It waits for Flare up to WAIT, runs for ENDS seconds, and is gone within five seconds whatever happens.
 *
 * On a phone the same film is a short video, made from this one ahead of time (/assets/open/, one for each outfit). The
 * phone's video chip plays it, the words sit on top as real type, and nothing heavy loads until it is over. If it is not
 * ready in time, or the phone is saving its battery and won't play it, the still version shows instead.
 */
const WAIT = 900;
const LANDS = 0.62;
const UNFOLDS = 1.0;
const SNAPS = 1.85;
const FLASH = 2.55;
const FLIES = 3.3;
const ENDS = 4.05;
const BLADES = 9;
/* The phone's video: it starts this far in, and its frame is this much taller than it is wide. */
const CUT_IN = 0.08;
const TALL = 2.4;
const TAU = Math.PI * 2;

const clamp = (x) => Math.max(0, Math.min(1, x));
const part = (t, a, b) => clamp((t - a) / (b - a));
const out = (k) => 1 - (1 - k) ** 3;
const both = (k) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);
const over = (k, c = 1.5) => 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2;
const mix = (a, b, k) => a + (b - a) * k;

const HTML = `
  <canvas class="cx-open__set" aria-hidden="true"></canvas>
  <div class="cx-open__lens" aria-hidden="true"><div class="cx-lens">
    <div class="cx-lens__ring"><svg viewBox="0 0 200 200"><defs><path id="cx-open-ring" d="M100 100m-94.2 0a94.2 94.2 0 1 1 188.4 0a94.2 94.2 0 1 1-188.4 0"/></defs><text><textPath href="#cx-open-ring" textLength="582">COCHRAN FILMS • ATLANTA, GEORGIA • VIDEO • PHOTOS • WEBSITES • SYSTEMS • </textPath></text></svg></div>
    <div class="cx-iris" data-iris="0.84" data-iris-by-hand></div>
    <div class="cx-cue" data-cue="sleep" data-cue-frame="full" data-cue-touch="off"><img src="/assets/flare/sleep.webp" alt="Flare with its mane closed" width="760" height="820"></div>
  </div></div>
  <p class="cx-open__words" aria-hidden="true"><b>Lights.</b><b>Camera.</b><b>Cochran Films.</b></p>
  <i class="cx-open__flash" aria-hidden="true"></i>
  <button class="cx-open__skip" type="button">Skip</button>`;

const seen = () => (document.hidden ? new Promise((go) => { document.addEventListener('visibilitychange', () => go(), { once: true }); }) : Promise.resolve());
/** Once the browser has put something on the screen. Building the 3D before that would leave it blank for a moment. */
const painted = () => new Promise((go) => {
  if (performance.getEntriesByName('first-contentful-paint').length) { go(); return; }
  const t = setTimeout(go, 500);
  try { new PerformanceObserver((l) => { if (l.getEntriesByName('first-contentful-paint').length) { clearTimeout(t); go(); } }).observe({ type: 'paint', buffered: true }); } catch { requestAnimationFrame(() => requestAnimationFrame(() => go())); }
});
const after = (ms) => new Promise((go) => { setTimeout(go, ms); });

export async function open({ iris, live, lite, calm, corner, resting }) {
  const root = document.documentElement;
  const hid = document.hidden;
  await seen();
  if (!root.classList.contains('cx-opening')) return;
  window.cxOpenOn = true;
  const began = hid ? performance.now() : window.cxOpenAt || performance.now();
  const box = document.createElement('div');
  box.className = 'cx-open';
  const gone = () => { box.remove(); root.classList.remove('cx-opening'); };
  try {
    if (calm.matches || resting) await still(box, gone);
    else if (window.cxFilm) { if (!(await pocket(box, gone, began, { iris, corner }))) await still(box, gone); } else await film(box, gone, began, { iris, live, lite, corner });
  } catch (e) {
    if (window.CFCue) window.CFCue.only(null);
    document.querySelectorAll('.is-waiting').forEach((el) => el.classList.remove('is-waiting'));
    gone();
  }
  document.dispatchEvent(new CustomEvent('cf:opened'));
}

/** Less motion, or Flare is off the clock: the name and a still, then the page. */
async function still(box, gone) {
  box.classList.add('cx-open--still');
  box.innerHTML = '<div><img src="/assets/flare/wave.webp" alt="Flare waving hello" width="820" height="820"><p>Cochran Films.</p></div>';
  document.body.append(box);
  await after(1100);
  box.classList.add('is-leaving');
  await after(320);
  gone();
}

/** Where the lens is headed: the page's own lens, a big Flare with no lens around him, or his corner. */
function landing(corner) {
  const onScreen = (el) => { const r = el.getBoundingClientRect(); return r.width > 40 && r.top > -r.height * 0.3 && r.bottom < innerHeight + r.height * 0.45; };
  const home = [...document.querySelectorAll('main .cx-lens')].find(onScreen) || null;
  const homeCue = home ? home.querySelector('.cx-cue[data-cue]') : [...document.querySelectorAll('main .cx-cue[data-cue]')].find(onScreen) || null;
  // A page that starts with a film: the lens closes to a dot in the middle of it, and the film takes over.
  const reel = homeCue ? null : [...document.querySelectorAll('main .br-film__screen')].find(onScreen) || null;
  const spot = () => {
    if (reel) { const r = reel.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: 3 }; }
    // A Flare with no lens around it: land so the two pictures of Flare lie exactly on top of each other.
    if (!home && homeCue) { const r = homeCue.getBoundingClientRect(); const w = (Math.min(r.height, r.width / 0.9)) / 0.92; return { x: r.left + r.width / 2, y: r.top + r.height / 2 - w * 0.065, w }; }
    if (home) { const r = home.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width }; }
    if (corner) { const r = corner.box.getBoundingClientRect(); const k = r.width / 112; return { x: r.left + 56 * k, y: r.bottom - 49 * k, w: 118 * k }; }
    return { x: innerWidth / 2, y: innerHeight / 2, w: 120 };
  };
  return { home, homeCue, spot };
}

/** Nine blades around a hole of radius r, out past the corners of the screen. */
function shutter(g, W, H, at, r, spin, alpha) {
  const R = Math.hypot(W, H) * 1.25;
  if (r > R * 0.9 || alpha <= 0) return null;
  const p = Array.from({ length: BLADES + 1 }, (_, i) => { const a = spin + (i / BLADES) * TAU; return [Math.cos(a) * r, Math.sin(a) * r, a]; });
  const swing = TAU / BLADES / 2 + Math.PI / 2;
  const end = (i) => { const a = p[i][2] - TAU / BLADES + swing; return [p[i][0] + Math.cos(a) * R, p[i][1] + Math.sin(a) * R]; };
  g.save();
  g.globalAlpha = alpha;
  g.translate(at.x, at.y);
  g.lineJoin = 'round';
  for (let i = 0; i < BLADES; i += 1) {
    const a = end(i);
    const b = end(i + 1);
    const k = 0.5 + 0.5 * Math.cos(p[i][2] + 2.4);
    g.beginPath();
    g.moveTo(p[i][0], p[i][1]);
    g.lineTo(p[i + 1][0], p[i + 1][1]);
    g.lineTo(b[0], b[1]);
    g.lineTo(a[0], a[1]);
    g.closePath();
    g.fillStyle = `rgb(${11 + 20 * k | 0},${10 + 17 * k | 0},${8 + 12 * k | 0})`;
    g.fill();
    g.strokeStyle = g.fillStyle;
    g.lineWidth = 1;
    g.stroke();
  }
  g.strokeStyle = 'rgba(255,178,0,.75)';
  g.lineWidth = 2;
  g.beginPath();
  for (let i = 1; i <= BLADES; i += 1) { const b = end(i); g.moveTo(p[i - 1][0], p[i - 1][1]); g.lineTo(p[i][0], p[i][1]); g.lineTo(b[0], b[1]); }
  g.stroke();
  g.restore();
  return p;
}

/** The phone's version. Says false if the video can't play, before anything has been shown. */
async function pocket(box, gone, began, { iris, corner }) {
  const reel = await Promise.race([window.cxFilm, after(Math.max(60, 1050 - (performance.now() - began)))]);
  if (!reel) return false;
  box.classList.add('cx-open--pocket');
  box.innerHTML = HTML.replace('<canvas', '<video class="cx-open__film" muted playsinline disablepictureinpicture disableremoteplayback aria-hidden="true"></video><canvas');
  document.body.append(box);
  const $ = (s) => box.querySelector(s);
  const reelEl = $('video');
  const url = URL.createObjectURL(reel);
  const clean = () => { reelEl.removeAttribute('src'); reelEl.load(); URL.revokeObjectURL(url); };
  const bail = () => { clean(); box.replaceChildren(); box.classList.remove('cx-open--pocket'); return false; };
  const lens = $('.cx-open__lens');
  const canvas = $('canvas');
  const flare = $('.cx-cue');
  const img = $('.cx-cue img');
  const W = innerWidth;
  const H = innerHeight;
  // The lens in the video lands exactly where the page draws its own
  const k = Math.max(1, H / (W * TALL));
  const size = W * 0.9 * k;
  const from = { x: W / 2, y: H * 0.43, w: size };
  Object.assign(reelEl.style, { width: `${W * k}px`, height: `${W * TALL * k}px`, left: `${(W - W * k) / 2}px`, top: `${0.43 * (H - W * TALL * k)}px` });
  box.style.setProperty('--words', `${from.y + size / 2}px`);
  Object.assign(lens.style, { width: `${size}px`, height: `${size}px`, opacity: '0' });
  iris($('.cx-iris'));
  $('.cx-iris').cxIris.set(0.84);
  box.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });

  const { home, homeCue, spot } = landing(corner);
  img.src = homeCue ? homeCue.querySelector('img').currentSrc || homeCue.querySelector('img').src : '/assets/flare/wave.webp';
  img.decode().catch(() => {});
  reelEl.muted = true;
  reelEl.src = url;
  // Autoplay is refused when a phone saves its battery. The still version covers that.
  const on = await Promise.race([reelEl.play().then(() => true, () => false), after(700).then(() => false)]);
  if (!on) return bail();
  box.classList.add('is-on');

  /* The words and the flash, handed to the browser in one go so nothing has to run while the film does. */
  const now = reelEl.currentTime + CUT_IN;
  const at = (t) => (t - now) * 1000;
  const words = [...box.querySelectorAll('.cx-open__words b')].map((el, i) => {
    const [a, b] = [[0.3, UNFOLDS], [UNFOLDS + 0.06, FLASH], [FLASH + 0.02, FLIES + 0.22]][i];
    const d = b - a;
    return el.animate([
      { opacity: 0, transform: 'translateY(44px) scale(0.86)', easing: 'cubic-bezier(0.2, 1.4, 0.4, 1)' },
      { opacity: 1, transform: 'none', offset: Math.min(0.9, 0.34 / d) },
      { opacity: 1, transform: 'none', offset: i === 2 ? 1 - 0.22 / d : 0.999 },
      { opacity: 0, transform: i === 2 ? 'translateY(24px)' : 'none' },
    ], { delay: at(a), duration: d * 1000, fill: 'both' });
  });
  const flash = $('.cx-open__flash').animate([{ opacity: 1 }, { opacity: 1, offset: 0.12, easing: 'cubic-bezier(0.1, 0.7, 0.3, 1)' }, { opacity: 0 }], { delay: at(FLASH - 0.03), duration: 530, fill: 'forwards' });

  /* It runs by itself until it is time to land, or until someone has seen enough. */
  await new Promise((go) => {
    const end = () => { removeEventListener('keydown', key); go(); };
    const key = (e) => { if (['Escape', 'Enter', ' ', 'Tab'].includes(e.key)) end(); };
    addEventListener('keydown', key);
    $('.cx-open__skip').addEventListener('click', end);
    reelEl.addEventListener('ended', end);
    setTimeout(end, at(FLIES));
  });
  $('.cx-open__skip').hidden = true;
  if (flash.playState !== 'finished') flash.cancel();
  words.slice(0, 2).forEach((a) => a.cancel());

  /* The landing: one picture that flies home, and the blades that open the page up behind it. */
  if (home) home.classList.add('is-waiting');
  if (homeCue) { homeCue.removeAttribute('data-cue-enter'); homeCue.classList.add('is-waiting'); }
  const T = (ENDS - FLIES) * 1000;
  const to = spot();
  const place = (f) => { const x = mix(from.x, to.x, f); const y = mix(from.y, to.y, f) - Math.sin(f * Math.PI) * H * 0.05; return { x, y, s: mix(1, to.w / size, f) }; };
  const STEPS = 24;
  lens.animate(Array.from({ length: STEPS + 1 }, (_, i) => { const p = place(both(clamp((i / STEPS) / 0.9))); return { transform: `translate3d(${p.x - size / 2}px, ${p.y - size / 2}px, 0) scale(${p.s})` }; }), { duration: T, fill: 'forwards' });
  lens.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 130, fill: 'forwards' });
  if (!home) for (const el of [$('.cx-lens__ring'), $('.cx-iris')]) el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.35 }, { opacity: 0, offset: 0.75 }, { opacity: 0 }], { duration: T, fill: 'forwards' });
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  const far = Math.hypot(W, H);
  await new Promise((done) => {
    const start = performance.now();
    const limit = setTimeout(done, T + 500);
    const tick = () => {
      const t = (performance.now() - start) / 1000;
      const f = place(both(clamp(t / (T / 1000) / 0.9)));
      if (t >= T / 1000) { clearTimeout(limit); done(); return; }
      const k2 = part(t, 0.04, T / 1000 - 0.06);
      const r = to.w * 0.4 * f.s + far * 1.05 * k2 * k2 * (3 - 2 * k2);
      g.clearRect(0, 0, W, H);
      const p = shutter(g, W, H, f, r, 0.3 + k2 * 1.2, part(t, 0, 0.13));
      if (t > 0.13) reelEl.style.visibility = 'hidden';
      if (p) {
        g.save();
        g.globalCompositeOperation = 'destination-out';
        g.translate(f.x, f.y);
        g.beginPath();
        p.slice(0, BLADES).forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1]));
        g.fill();
        g.restore();
      }
      requestAnimationFrame(tick);
    };
    tick();
  });
  if (home) home.classList.remove('is-waiting');
  if (homeCue) homeCue.classList.remove('is-waiting');
  if (!homeCue && corner) corner.arrive();
  flare.remove();
  gone();
  clean();
  return true;
}

async function film(box, gone, began, { iris, live, lite, corner }) {
  box.innerHTML = HTML;
  document.body.append(box);
  const $ = (s) => box.querySelector(s);
  const lens = $('.cx-open__lens');
  const disc = $('.cx-iris');
  const ring = $('.cx-lens__ring');
  const flare = $('.cx-cue');
  const words = [...box.querySelectorAll('.cx-open__words b')];
  const flash = $('.cx-open__flash');
  const canvas = $('.cx-open__set');
  const g = canvas.getContext('2d');
  iris(disc);
  for (const n of ['cheer', 'thumbs']) new Image().src = `/assets/flare/${n}.webp`;
  ['wheel', 'touchmove'].forEach((n) => box.addEventListener(n, (e) => e.preventDefault(), { passive: false }));

  let W = 0;
  let H = 0;
  let dpr = 1;
  let size = 0;
  let from = null;
  const fit = () => {
    W = innerWidth;
    H = innerHeight;
    dpr = Math.min(devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    size = Math.min(W * 0.9, H * 0.66, 600);
    lens.style.width = `${size}px`;
    lens.style.height = `${size}px`;
    from = { x: W / 2, y: H * 0.43, w: size };
    box.style.setProperty('--words', `${from.y + size / 2}px`);
  };
  fit();
  addEventListener('resize', fit);

  // Flare comes along as soon as the 3D is ready. Until then the stills play the same part.
  let actor = null;
  /** Where he looks, until he is told otherwise. A moving mouse still catches his eye. */
  const eyes = (x, y) => { if (actor) { actor.at = [x, y]; actor.glance = 9; } };
  await painted();
  if (!lite()) {
    const ready = live(flare).then((s) => {
      if (!s || !window.CFCue.able()) return;
      s.warm();
      window.CFCue.only(s);
      actor = s;
      eyes(0, 0);
    });
    await Promise.race([ready, after(Math.max(0, WAIT - (performance.now() - began)))]);
  }
  box.classList.add('is-on');

  const { home, homeCue, spot } = landing(corner);

  /** The set behind the lens: dark, warm in the middle, with the light turning slowly round. */
  function set(t, at) {
    g.fillStyle = '#0b0a08';
    g.fillRect(0, 0, W, H);
    const far = Math.hypot(W, H) * 0.62;
    const glow = g.createRadialGradient(at.x, at.y, size * 0.3, at.x, at.y, far);
    const lit = 0.35 + 0.65 * out(part(t, UNFOLDS, UNFOLDS + 0.35));
    glow.addColorStop(0, `rgba(255,150,0,${0.62 * lit})`);
    glow.addColorStop(0.45, `rgba(150,72,0,${0.34 * lit})`);
    glow.addColorStop(1, 'rgba(20,12,4,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    // Beams
    const beam = 0.5 * out(part(t, UNFOLDS, UNFOLDS + 0.5));
    if (beam > 0) {
      const ray = g.createRadialGradient(at.x, at.y, size * 0.4, at.x, at.y, far);
      ray.addColorStop(0, `rgba(255,196,70,${beam})`);
      ray.addColorStop(1, 'rgba(255,170,30,0)');
      g.fillStyle = ray;
      g.beginPath();
      for (let i = 0; i < BLADES; i += 1) {
        const a = (i / BLADES) * TAU + t * 0.22 + (1 - out(part(t, UNFOLDS, UNFOLDS + 0.7))) * -0.8;
        g.moveTo(at.x, at.y);
        g.arc(at.x, at.y, far, a, a + 0.23);
        g.closePath();
      }
      g.fill();
    }
  }

  const blades = (at, r, spin, alpha) => shutter(g, W, H, at, r, spin, alpha);

  /** Little blades fly out when the mane opens. */
  const bits = Array.from({ length: 27 }, (_, i) => ({ a: (i / 27) * TAU + ((i * 7) % 5) * 0.05, v: 0.62 + ((i * 13) % 9) / 11, s: 0.5 + ((i * 5) % 7) / 8, c: ['#ffb200', '#ea7600', '#fbeed6'][i % 3], r: (i % 2 ? 1 : -1) * (2 + (i % 4)) }));
  function burst(t, at) {
    const k = part(t, UNFOLDS + 0.06, UNFOLDS + 1.05);
    if (k <= 0 || k >= 1) return;
    const u = Math.min(W, H) / 700;
    for (const b of bits) {
      const d = size * 0.42 + out(k) * b.v * Math.max(W, H) * 0.42;
      g.save();
      g.translate(at.x + Math.cos(b.a) * d, at.y + Math.sin(b.a) * d + k * k * 90);
      g.rotate(b.a + b.r * k);
      g.globalAlpha = 1 - k ** 3;
      g.fillStyle = b.c;
      const l = 30 * b.s * (0.7 + u * 0.6);
      g.beginPath();
      g.moveTo(-l, 0);
      g.quadraticCurveTo(-l * 0.1, -l * 0.62, l, -l * 0.12);
      g.quadraticCurveTo(0, l * 0.34, -l, 0);
      g.fill();
      g.restore();
    }
  }

  // Flare's part, in order
  const cast = (name, img) => () => { if (actor) actor.pose(name); if (img) flare.querySelector('img').src = `/assets/flare/${img}.webp`; };
  const script = [
    [LANDS, () => { if (actor) { actor.entered = true; actor.squash = 0.34; } }],
    [UNFOLDS, () => { cast('stand', 'cheer')(); if (actor) actor.hop(0.75); }],
    [UNFOLDS + 0.3, () => eyes(-0.95, 0.1)],
    [UNFOLDS + 0.62, () => eyes(0.9, 0.05)],
    [SNAPS, () => { if (actor && !skipped) { eyes(0, 0); actor.snap(); } }],
    [FLASH + 0.05, () => {
      // Everything the page needs gets made behind the flash.
      if (home) home.classList.add('is-waiting');
      if (homeCue) { homeCue.removeAttribute('data-cue-enter'); homeCue.classList.add('is-waiting'); if (actor) live(homeCue).then((s) => { if (s && actor) { actor.frame = s.frame; actor.turn = s.turn; } }); }
    }],
    [FLASH + 0.42, () => { if (actor && !skipped) actor.pose('thumbs'); if (!actor) cast('thumbs', 'thumbs')(); }],
    [FLIES, () => {
      box.classList.add('is-landing');
      if (homeCue && actor) { actor.setSlate(homeCue.dataset.cueSlate); actor.pose(homeCue.dataset.cue); }
      else if (homeCue) flare.querySelector('img').src = homeCue.querySelector('img').src;
      else if (actor) actor.pose('wave');
    }],
  ];
  let next = 0;
  let skipped = false;
  let start = performance.now();
  const skip = () => {
    const t = (performance.now() - start) / 1000;
    if (skipped || t >= FLIES) return;
    skipped = true;
    start -= (FLIES - t) * 1000;
  };
  $('.cx-open__skip').addEventListener('click', skip);
  const key = (e) => { if (['Escape', 'Enter', ' ', 'Tab', 'ArrowDown', 'PageDown'].includes(e.key)) skip(); };
  addEventListener('keydown', key);

  function frame(t) {
    while (next < script.length && t >= script[next][0]) { script[next][1](); next += 1; }
    // The drop, and the shutter, follow the film's clock
    if (actor) {
      const d = part(t, 0.14, LANDS);
      if (t < LANDS) { actor.entered = false; actor.enterT = 0; actor.air = (1 - d * d) * 6; }
      if (!skipped && actor.snapT !== undefined && t < FLIES) actor.snapT = Math.max(actor.snapT, t - SNAPS - 0.02);
    } else flare.style.transform = t < LANDS ? `translateY(${-(1 - part(t, 0.14, LANDS) ** 2) * 160}%)` : '';

    // The lens
    const fly = both(part(t, FLIES, ENDS - 0.08));
    const to = spot();
    const grow = over(part(t, 0.02, 0.6), 1.2);
    const kick = t > FLASH ? Math.exp(-(t - FLASH) * 9) * 0.05 : 0;
    const at = { x: mix(from.x, to.x, fly), y: mix(from.y, to.y, fly) - Math.sin(fly * Math.PI) * H * 0.05 };
    const scale = mix(1, to.w / from.w, fly) * (0.3 + 0.7 * grow) * (1 + kick);
    lens.style.transform = `translate3d(${at.x - size / 2}px, ${at.y - size / 2}px, 0) scale(${scale})`;
    if (!home && homeCue) { ring.style.opacity = 1 - part(fly, 0.35, 0.9); disc.style.opacity = ring.style.opacity; }
    flare.style.clipPath = t < LANDS ? 'inset(-2.3% 6% 0 6% round 50% 50% 0 0 / 46% 46% 0 0)' : '';
    let gape = 0.84 * over(part(t, 0.16, 0.8), 1.1);
    if (!skipped && t > FLASH - 0.12) gape *= t < FLASH ? 1 - part(t, FLASH - 0.12, FLASH) * 0.97 : 0.03 + 0.97 * over(part(t, FLASH, FLASH + 0.45), 1.2);
    disc.cxIris.set(gape);

    // The set
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const far = Math.hypot(W, H);
    if (t < FLIES) {
      set(t, at);
      burst(t, at);
      const k = both(part(t, 0, 0.95));
      if (k < 1) blades(at, size * 0.2 + far * 0.95 * k, 1.5 - k * 1.3, 1);
    } else {
      const k = part(t, FLIES + 0.04, ENDS - 0.06);
      const r = to.w * 0.4 * scale + far * 1.05 * k * k * (3 - 2 * k);
      set(t, at);
      const p = blades(at, r, 0.3 + k * 1.2, part(t, FLIES, FLIES + 0.16));
      g.save();
      g.globalCompositeOperation = 'destination-out';
      g.fillStyle = '#000';
      g.translate(at.x, at.y);
      g.beginPath();
      if (p) p.slice(0, BLADES).forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](q[0], q[1])); else g.rect(-far * 2, -far * 2, far * 4, far * 4);
      g.fill();
      g.restore();
    }

    // The words and the flash
    const bye = part(t, FLIES, FLIES + 0.22);
    [[0.3, UNFOLDS], [UNFOLDS + 0.06, FLASH], [FLASH + 0.02, 9]].forEach(([a, b], i) => {
      const k = part(t, a, a + 0.34);
      const on = t >= a && t < b ? 1 : 0;
      words[i].style.opacity = on * Math.min(1, k * 3) * (1 - bye);
      words[i].style.transform = `translateY(${(1 - over(k, 1.8)) * 44 + bye * 24}px) scale(${0.86 + 0.14 * over(k, 1.8)})`;
    });
    flash.style.opacity = !skipped && t > FLASH - 0.03 ? Math.max(0, 1 - part(t, FLASH + 0.03, FLASH + 0.5)) ** 1.6 : 0;
  }

  await new Promise((done) => {
    const last = began + 4850;
    // Someone who left for another tab comes back to the page, not to half a film.
    const limit = setTimeout(done, Math.max(200, last - performance.now()));
    const tick = () => {
      const now = performance.now();
      const t = (now - start) / 1000;
      if (t >= ENDS || now >= last) { clearTimeout(limit); done(); return; }
      frame(t);
      requestAnimationFrame(tick);
    };
    tick();
  });

  removeEventListener('resize', fit);
  removeEventListener('keydown', key);
  while (next < script.length) { script[next][1](); next += 1; }
  const cue = window.CFCue;
  if (home) home.classList.remove('is-waiting');
  if (homeCue) homeCue.classList.remove('is-waiting');
  if (homeCue && actor) { const s = await live(homeCue); if (s) { actor.glance = 0; s.takeOver(actor); } }
  if (cue) { cue.unmount(flare); cue.only(null); }
  if (!homeCue && corner) corner.arrive();
  gone();
}
