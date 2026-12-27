/**
 * What every page of cochranfilms.com runs: the menu, the opening aperture, Flare's stages, and Flare the guide.
 * Nothing on a page depends on this file to be readable. Styles: /css/cf-chrome.css and /css/cf.css.
 */
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const path = (location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1')) || '/';
/** @type {(s: string, el?: ParentNode) => any} */
const $ = (s, el = document) => el.querySelector(s);
/** @type {(s: string, el?: ParentNode) => any[]} */
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
root.classList.add('cx-js');

/* Stamped in by scripts/site/chrome.mjs from the names used below. */
const ICONS = /* cf:icons */{ 'aperture': '<circle cx="12" cy="12" r="10"/><path d="m14.31 8 5.74 9.94"/><path d="M9.69 8h11.48"/><path d="m7.38 12 5.74-9.94"/><path d="M9.69 16 3.95 6.06"/><path d="M14.31 16H2.83"/><path d="m16.62 12-5.74 9.94"/>', 'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', 'blocks': '<path d="M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2"/><rect x="14" y="2" width="8" height="8" rx="1"/>', 'book-open': '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>', 'camera': '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>', 'clapperboard': '<path d="m12.296 3.464 3.02 3.956"/><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m6.18 5.276 3.1 3.899"/>', 'glasses': '<circle cx="6" cy="15" r="4"/><circle cx="18" cy="15" r="4"/><path d="M14 15a2 2 0 0 0-2-2 2 2 0 0 0-2 2"/><path d="M2.5 13 5 7c.7-1.3 1.4-2 3-2"/><path d="M21.5 13 19 7c-.7-1.3-1.5-2-3-2"/>', 'id-card': '<path d="M13 19a4 4 0 0 0-8 0"/><path d="M16 10h2"/><path d="M16 14h2"/><circle cx="9" cy="12" r="3"/><rect x="2" y="5" width="20" height="14" rx="2"/>', 'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>', 'mail': '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>', 'message-circle': '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>', 'mic': '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>', 'monitor': '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>', 'moon': '<path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/>', 'party-popper': '<path d="M10 2.015a3 3 0 0 1 .836 3.216"/><path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2"/><path d="M15 2h.01"/><path d="M21 16h.01"/><path d="M22 11.764a3 3 0 0 0-4.246.247"/><path d="M22 7h.01"/><path d="M3.828 15.828 8.13 20.13"/><path d="m5.46 11.462 7.001 7"/><path d="M6 3h.01"/><path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z"/>', 'phone': '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>', 'printer': '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>', 'smile-plus': '<path d="M13.267 2.08a10 10 0 1 0 8.653 8.653"/><path d="M15 10V9"/><path d="M16 5h6"/><path d="M16.472 15a6 6 0 0 1-8.943 0"/><path d="M19 2v6"/><path d="M9 10V9"/>', 'tags': '<path d="M13.172 2a2 2 0 0 1 1.414.586l6.71 6.71a2.4 2.4 0 0 1 0 3.408l-4.592 4.592a2.4 2.4 0 0 1-3.408 0l-6.71-6.71A2 2 0 0 1 6 9.172V3a1 1 0 0 1 1-1z"/><path d="M2 7v6.172a2 2 0 0 0 .586 1.414l6.71 6.71a2.4 2.4 0 0 0 3.191.193"/><circle cx="10.5" cy="6.5" r=".5" fill="currentColor"/>', 'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>', 'video': '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>', 'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>' }/* /cf:icons */;
const icon = (name, cls = '') => `<svg class="cx-icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ''}</svg>`;

/* ——— Menu ——— */
const menu = $('.cx-menu');
const toggle = $('.cx-head__toggle');
if (menu && toggle) {
  menu.inert = true;
  const set = (open) => {
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    toggle.setAttribute('aria-expanded', String(open));
    $('.cx-hide', toggle).textContent = open ? 'Close the menu' : 'Open the menu';
    root.classList.toggle('cx-lock', open);
    clearTimeout(menu.cxT);
    if (open) wake(menu); else menu.cxT = setTimeout(() => $$('.cx-cue', menu).forEach(park), 700);
  };
  toggle.addEventListener('click', () => set(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { set(false); toggle.focus(); } });
  matchMedia('(min-width: 1041px)').addEventListener('change', (e) => { if (e.matches) set(false); });
}

/* ——— The aperture: seven dark blades that open onto gold ——— */
function iris(el) {
  const N = 9;
  const R = 100;
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '-101 -101 202 202');
  svg.setAttribute('aria-hidden', 'true');
  const blades = Array.from({ length: N }, () => { const p = document.createElementNS(NS, 'path'); svg.append(p); return p; });
  el.append(svg);
  const lineTo = (x, y, ux, uy) => { const b = x * ux + y * uy; return -b + Math.sqrt(Math.max(0, b * b - (x * x + y * y) + R * R)); };
  let now = -1;
  function set(t) {
    now = t;
    const r = R * (0.015 + 1.02 * t);
    const spin = (1 - t) * 1.7;
    const P = Array.from({ length: N + 1 }, (_, i) => { const a = spin + (i / N) * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; });
    const Q = [];
    for (let i = 0; i < N; i += 1) {
      const [x, y] = P[i];
      const [nx, ny] = P[i + 1];
      const l = Math.hypot(nx - x, ny - y);
      const ux = (nx - x) / l;
      const uy = (ny - y) / l;
      const k = lineTo(nx, ny, ux, uy);
      Q[i + 1] = [nx + ux * k, ny + uy * k];
    }
    Q[0] = Q[N];
    blades.forEach((b, i) => {
      const f = (p) => `${p[0].toFixed(2)} ${p[1].toFixed(2)}`;
      // The two empty dots keep each blade's bounds the same as it turns, or the browser can skip a slice of it
      b.setAttribute('d', `M-101 -101h0M101 101h0M${f(P[i])}L${f(P[i + 1])}L${f(Q[i + 1])}A${R} ${R} 0 0 0 ${f(Q[i])}Z`);
      const a = spin + ((i + 1.4) / N) * Math.PI * 2;
      const k = 0.5 + 0.5 * Math.cos(a + 2.2);
      b.setAttribute('fill', `rgb(${Math.round(20 + 34 * k)} ${Math.round(18 + 29 * k)} ${Math.round(14 + 20 * k)})`);
    });
  }
  const rest = Number(el.dataset.iris || 0.86);
  let run = 0;
  function to(goal, ms, ease) {
    cancelAnimationFrame(run);
    if (calm.matches) { set(rest); return Promise.resolve(); }
    const from = now;
    const start = performance.now();
    return new Promise((done) => {
      const tick = (t) => {
        const k = Math.min(1, (t - start) / ms);
        set(from + (goal - from) * ease(k));
        if (k < 1) run = requestAnimationFrame(tick); else done();
      };
      run = requestAnimationFrame(tick);
    });
  }
  const back = (k) => { const c = 1.35; return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2); };
  const quick = (k) => k * k;
  el.cxIris = { set: (t) => { cancelAnimationFrame(run); set(t); }, snap: () => to(0.04, 130, quick).then(() => to(rest, 640, back)) };
  set(calm.matches ? rest : 0.02);
  el.classList.add('is-ready');
  if (!calm.matches && !el.hasAttribute('data-iris-by-hand')) {
    let seen = false;
    new IntersectionObserver((rows, io) => { if (!seen && rows.some((r) => r.isIntersecting)) { seen = true; io.disconnect(); setTimeout(() => to(rest, 1150, back), 140); } }, { threshold: 0.2 }).observe(el);
  }
}
$$('[data-iris]').forEach(iris);

/* ——— Flare's stages ——— */
const LOOK = 'cf-flare-v1';
/** What this visitor picked: a jacket, the shades, and whether Flare is off the clock. Kept in this browser only. */
function outfit() {
  try { return { jacket: 'cream', shades: false, rest: false, ...JSON.parse(localStorage.getItem(LOOK) || '{}') }; } catch { return { jacket: 'cream', shades: false, rest: false }; }
}
function dress(next) {
  const o = { ...outfit(), ...next };
  try { localStorage.setItem(LOOK, JSON.stringify(o)); } catch { /* private window: it lasts until they leave */ }
  if (window.CFCue) window.CFCue.wear(o);
  document.dispatchEvent(new CustomEvent('cf:look', { detail: o }));
}
/** Nothing heavy starts until the opening film is over. */
const opened = root.classList.contains('cx-opening') ? new Promise((go) => { document.addEventListener('cf:opened', () => go(), { once: true }); setTimeout(go, 6500); }) : Promise.resolve();
const cues = $$('.cx-cue[data-cue]');
/* What a pointing Flare is there to point out, where the page doesn't say. */
[['.cx-menu__end .cx-cue', '.cx-btn'], ['.cta-card .cx-cue', '.btn']].forEach(([who, what]) => $$(who).forEach((el) => { if (!el.dataset.aim) el.dataset.aim = what; }));
let loaded = null;
/* A phone or a tablet: the page is moved by hand, and every bit of the chip's time matters while it moves. */
const touch = matchMedia('(pointer: coarse)');
/* He starts a phone one notch softer than a desk, which nobody can see at that size and the phone can feel. */
const START = !touch.matches ? 0 : /** @type {any} */ (navigator).deviceMemory <= 4 ? 2 : 1;
try { if (START && !sessionStorage.getItem('cf-flare-level')) sessionStorage.setItem('cf-flare-level', String(START)); } catch { /* private window */ }
let moved = -1e4;
addEventListener('scroll', () => { moved = performance.now(); }, { passive: true, capture: true });
/** A moment when nobody is scrolling and the browser has nothing better to do. Waits up to a few seconds for one. */
const calmly = async () => {
  if (touch.matches) for (let i = 0; i < 40 && performance.now() - moved < 260; i += 1) await new Promise((go) => { setTimeout(go, 90); });
  await new Promise((go) => { if (window.requestIdleCallback) requestIdleCallback(() => go(), { timeout: 500 }); else setTimeout(go, 40); });
};
const lite = () => calm.matches || (navigator.connection && navigator.connection.saveData);
/**
 * How sharp Flare is drawn. He keeps his own watch and steps down when frames come late (window.CFCue.level), and this
 * decides what counts. A page that is still loading is not a slow device, so that never costs him anything. He only gives up
 * his 3D for still pictures where he truly can't move, never for a rough patch, and he gets his sharpness back once there
 * is time for it. The next page starts from what this one could do, one step better.
 */
function steady(cue) {
  const { level } = cue;
  const SOFT = 3; // the softest he gets while he is still himself
  const save = () => { try { sessionStorage.setItem('cf-flare-level', String(Math.max(START, Math.min(level.n, SOFT) - 1))); } catch { /* private window */ } };
  let calmFrom = performance.now() + 1500;
  let best = START;
  let tried = 0;
  let last = 0;
  let hard = 0;
  level.n = Math.min(level.n, SOFT);
  const saves = () => { level.due = 45; };
  if (window.cxSaver) saves();
  const rest = () => {
    const gaps = [];
    let at = 0;
    const tick = (now) => {
      if (at) gaps.push(now - at);
      at = now;
      if (gaps.length < 5) { requestAnimationFrame(tick); return; }
      cue.only(window.cxStar || null);
      window.cxSaver = gaps.sort((a, b) => a - b)[1] > 28;
      if (window.cxSaver) saves(); else { level.n = Math.min(SOFT, level.n + 1); save(); }
    };
    cue.only({});
    requestAnimationFrame(tick);
  };
  // Waking up a new Flare takes a moment of its own
  document.addEventListener('cue:live', () => { calmFrom = Math.max(calmFrom, performance.now() + 700); });
  level.down = (ms) => {
    const now = performance.now();
    if (now < calmFrom || now - (window.cxBusy || 0) < 400) return;
    // It was fine until he got sharper, so that is as sharp as he gets here.
    if (tried && now - tried < 5000) best = Math.min(SOFT, level.n + 1);
    last = now;
    // A steady 30 a second can be a phone that is saving its battery, which stays that way whatever he does. He holds still
    // for a few frames to find out, and if so that is his normal pace and he keeps his good picture.
    if (window.cxSaver && level.due < 45) { saves(); return; }
    if (window.cxSaver === undefined && ms > 30 && ms < 37) { rest(); return; }
    if (level.n < SOFT) { level.n += 1; hard = 0; } else if (ms > 85) { hard += 1; if (hard > 3) level.n = SOFT + 1; } else hard = 0;
    save();
  };
  /** A 3D scene that can't keep up on its own asks him to help out. That holds until the next page. */
  level.help = () => { if (level.n >= SOFT) return false; level.n += 1; best = level.n; save(); return true; };
  /** Whether this device has had trouble keeping up. */
  level.behind = () => level.n > START;
  setInterval(() => {
    const now = performance.now();
    if (document.hidden || level.n > SOFT || level.n <= best || now - last < 4000 || now - tried < 4000 || now - moved < 500 || ![...cue.stages].some((s) => s.visible && s.live)) return;
    tried = now;
    level.n -= 1;
    save();
  }, 1000);
}
function load() {
  if (!loaded) loaded = import(/* cf:cue */'/js/cue.js?v=9664451d'/* /cf:cue */).then(() => { steady(window.CFCue); window.CFCue.wear(outfit()); return window.CFCue.ready(); }).then(() => window.CFCue).catch(() => null);
  return loaded;
}
/**
 * On a phone the Flare in the corner is as big as a thumb, and drawing him takes as much as a whole 3D scene does. So while
 * one of those has the screen he is drawn on every other frame, and on every third one while the page is moving. He moves
 * exactly the same, and as soon as he has the screen to himself he is drawn on every frame again.
 */
function share(s) {
  if (!s || s.cxShares || !touch.matches) return s;
  s.cxShares = true;
  const { draw } = s;
  let n = 0;
  s.draw = function shared(state) {
    const now = performance.now();
    if (this.live && this.w < 130 && now - Math.max(window.cxBusy || 0, window.cxShare || 0) < 250) { n += 1; if (n % (now - moved < 150 ? 3 : 2)) return; }
    draw.call(this, state);
  };
  return s;
}
function live(el) { return load().then((cue) => (cue ? share(cue.mount(el)) : null)); }
/** He goes back to being a picture, so nothing is spent on a Flare nobody can see. */
function park(el) { if (el.cueStage) { window.CFCue.unmount(el); el.classList.remove('is-live'); } }
/* A phone that has trouble keeping up gets some help while it is being scrolled: Flare holds still, all but the one who
   walks down the page with you, and picks up where he was as soon as it stops. The homepage film keeps its own Flare going
   (window.cxStar), and in a 3D scene he never stops. On any other phone he keeps moving the whole time. */
if (touch.matches) {
  let held = false;
  /** @type {any} */
  let end = 0;
  let from = 0;
  addEventListener('scroll', () => {
    const cue = window.CFCue;
    if (!cue || root.classList.contains('cx-opening') || (!held && !cue.level.behind())) return;
    clearTimeout(end);
    if ([...cue.stages].some((s) => s.visible && s.el.closest('[data-scene]'))) { if (held) { held = false; cue.only(null); } from = scrollY; return; }
    end = setTimeout(() => { held = false; from = scrollY; cue.only(null); }, 130);
    if (held || Math.abs(scrollY - from) < 6) return;
    held = true;
    const walks = [...cue.stages].find((s) => s.visible && s.el.hasAttribute('data-walk'));
    cue.only(window.cxStar || walks || {});
  }, { passive: true });
}
/** Bring to life every Flare inside something that was hidden until now. */
function wake(el) { if (!lite()) $$('.cx-cue[data-cue]', el).forEach(live); }
if (!lite()) {
  const near = new IntersectionObserver((rows) => rows.forEach((r) => { if (r.isIntersecting) { near.unobserve(r.target); calmly().then(() => live(r.target)); } }), { rootMargin: '300px' });
  const start = () => opened.then(calmly).then(() => cues.forEach((el) => { if (!el.closest('.cx-menu, .cx-who')) near.observe(el); }));
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}
/* ——— The 3D scenes. Each one loads when it is close, and gives its section back as it was if it can't run. ——— */
const scenes = lite() || !window.WebGL2RenderingContext ? [] : $$('[data-scene]');
if (scenes.length) {
  root.classList.add('cx-3d');
  // The portfolio is one long take, so he starts it with his clapperboard. The board says so.
  const take = $('.cx-take') && $('.cx-hero .cx-cue');
  if (take) Object.assign(take.dataset, { cue: 'slate', cueSlate: 'The one\\ntake|1|1', cueClap: '2400' });
  // Through the lens starts out as a light version that needs nothing but a few pictures. The 3D one takes over when it is ready.
  scenes.filter((el) => el.dataset.scene === 'lens').forEach((el) => import(/* cf:ride */'/js/ride.js?v=2cb952de'/* /cf:ride */).then((m) => m.ride(el)).catch(() => el.classList.add('is-plain')));
  setTimeout(() => scenes.forEach((el) => el.classList.add('is-plain')), 6000); // whatever happens, the photo is never kept waiting
  // All of them are put together once the page has settled, the closest one first. Someone who scrolls fast moves theirs up.
  const close = new IntersectionObserver((rows) => rows.forEach((r) => {
    if (!r.isIntersecting) return;
    close.unobserve(r.target);
    bring().then((m) => m.mount(r.target)).catch(() => r.target.classList.add('is-flat'));
  }), { rootMargin: '220% 0px' });
  const code = /* cf:scenes */'/js/scenes.js?v=5534449b'/* /cf:scenes */;
  const bring = () => import(code);
  const watch = () => {
    // The code comes along during the opening film, so it only has to be run afterwards.
    const early = document.createElement('link');
    early.rel = 'modulepreload';
    early.href = code;
    document.head.append(early);
    return opened.then(() => { scenes.forEach((el) => close.observe(el)); return calmly(); }).then(bring).then((m) => scenes.forEach((el) => m.mount(el))).catch(() => { /* each one answers for itself above */ });
  };
  if (document.readyState === 'complete') watch(); else addEventListener('load', watch);
  // The code still isn't here after all this time: the parts further down become the finished page they are without it.
  setTimeout(() => { if (!window.CFScenes) scenes.forEach((el) => { if (el.getBoundingClientRect().top > innerHeight) el.classList.add('is-flat'); }); }, 14000);
  // On a phone the picture of the premiere already has him on his mark, above the words. The scene measures it the same way.
  const carpet = $('.fl-premiere__stick');
  if (carpet && innerWidth <= 900) (document.fonts ? document.fonts.ready : opened).then(() => {
    if (carpet.parentElement.matches('.is-live, .is-flat')) return;
    const head = parseFloat(getComputedStyle(carpet).getPropertyValue('--cx-head')) || 62;
    const floor = $('.fl-premiere__words', carpet).getBoundingClientRect().top - carpet.getBoundingClientRect().top;
    const all = (floor - head) / 7.45;
    const unit = Math.min(all < 40 ? (floor - head) / 6.1 : all, (innerWidth * 1.1) / 7.9);
    carpet.style.setProperty('--s', `${(unit * 6.426).toFixed(1)}px`);
    carpet.style.setProperty('--floor', `${floor.toFixed(0)}px`);
    carpet.style.setProperty('--at', `${(floor - unit * 6.24).toFixed(1)}px`);
  });
  // The theater's curtains are a picture until the real ones hang in the same place. If those take too long, the film shows anyway.
  const hall = $('.cx-room[data-scene]');
  if (hall) {
    /** @type {any} */
    let late = 0;
    const ready = () => hall.matches('.is-live, .is-flat');
    const seat = new IntersectionObserver((rows) => { clearTimeout(late); if (ready()) seat.disconnect(); else if (rows[rows.length - 1].isIntersecting) late = setTimeout(() => { if (!ready()) hall.classList.add('is-late'); }, 1800); }, { threshold: 0.4 });
    seat.observe(hall);
  }
}
/* ——— Meet Flare, the homepage film. It comes along when it is close, and brings its own styles. ——— */
const reel = $('[data-flare-film]');
if (reel) {
  const near = new IntersectionObserver((rows) => {
    if (!rows.some((r) => r.isIntersecting)) return;
    near.disconnect();
    opened.then(calmly).then(() => {
      const [js, css] = /* cf:meet */['/js/meet.js?v=2b9638f4', '/css/cf-meet.css?v=1b76ef09']/* /cf:meet */;
      const look = document.createElement('link');
      look.rel = 'stylesheet';
      look.href = css;
      const styled = new Promise((go, no) => { look.onload = go; look.onerror = no; });
      document.head.append(look);
      return Promise.all([import(js), styled]).then(([m]) => m.film({ box: reel, iris, live, lite, dress, outfit }));
    }).catch(() => reel.classList.add('is-plain'));
  }, { rootMargin: '900px 0px' });
  near.observe(reel);
}
/* A clap of the board snaps the aperture behind it. */
document.addEventListener('cue:clap', (e) => { const i = e.target.closest('[data-cue-scene]') && $('[data-iris]', e.target.closest('[data-cue-scene]')); if (i && i.cxIris) i.cxIris.snap(); });
document.addEventListener('cue:tap', (e) => {
  const el = /** @type {HTMLElement} */ (e.target);
  const boards = (el.dataset.cueBoards || '').split('||').filter(Boolean);
  if (!boards.length || !el.cueStage) return;
  el.cxBoard = ((el.cxBoard || 0) + 1) % boards.length;
  setTimeout(() => el.cueStage && el.cueStage.setSlate(boards[el.cxBoard]), 260);
});
/* ——— Pointing. Whatever you are about to press, the Flare beside it points straight at it for as long as you are on it. ——— */
let aimer = null;
let aimed = null;
/** @type {any} */
let letGo = 0;
function besides(a) {
  const area = a.closest('.cx-menu, .cx-guide__panel, .cta-card, section');
  const el = area && $$('.cx-cue[data-cue]', area).find((c) => !a.contains(c) && !c.contains(a) && !c.matches('[data-walk], [data-cue-total], [data-cue-rate], [data-star]') && c.getClientRects().length);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return r.bottom > 40 && r.top < innerHeight - 40 ? el : null;
}
function aimAt(a, hold) {
  clearTimeout(letGo);
  if (a === aimed && !hold) return;
  const el = a && besides(a);
  if (aimer && aimer !== el && aimer.cueStage && aimer.cueStage.name === 'aim') aimer.cueStage.aim(null);
  aimed = el ? a : null;
  aimer = el;
  if (el && el.cueStage) el.cueStage.aim(a, hold);
  // Still loading: point as soon as it can, if you are still there.
  else if (el && !lite()) live(el).then((s) => { if (s && aimed === a) s.aim(a, hold); });
}
const PRESS = 'a, button, label, summary';
document.addEventListener('pointerover', (e) => {
  if (e.pointerType !== 'mouse') return;
  const a = e.target.closest(PRESS);
  if (a) aimAt(a);
  else if (aimed) { clearTimeout(letGo); letGo = setTimeout(() => aimAt(null), 280); }
}, { passive: true });
root.addEventListener('pointerleave', () => aimAt(null));
document.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { const a = e.target.closest(PRESS); if (a) aimAt(a, 1600); } }, { passive: true });
document.addEventListener('focusin', (e) => { if (e.target.matches(PRESS) && e.target.matches(':focus-visible')) aimAt(e.target, 3000); });
/* The hero board claps itself once, so people know it can. */
$$('.cx-cue[data-cue="slate"][data-cue-clap]').forEach((el) => el.addEventListener('cue:live', () => setTimeout(() => el.cueStage && el.cueStage.clap(), Number(el.dataset.cueClap) || 2200), { once: true }));

/* On the pricing page Flare holds up the total, and claps when it changes. */
$$('[data-cue-total]').forEach((el) => {
  let sum = null;
  const show = (clap) => {
    if (!sum || !el.cueStage) return;
    el.cueStage.setSlate(sum.count ? `Total\\n$${sum.total.toLocaleString()}|${sum.count}|1` : 'Your\\ntotal|0|1');
    if (clap) el.cueStage.clap();
  };
  document.addEventListener('cf:package', (e) => { const up = sum && e.detail.total > sum.total; sum = e.detail; show(up); });
  el.addEventListener('cue:live', () => show(false), { once: true });
});

/* ——— Things that move as you get to them. The stylesheets do it with view timelines. Safari before 26 and Firefox don't
   have those, so there the same moves are played from here: once, when you get to them, or along with the page. ——— */
if (!calm.matches && Element.prototype.animate && !(window.CSS && CSS.supports('animation-timeline: view()'))) {
  const OUT = 'cubic-bezier(0.2, 0.85, 0.25, 1)';
  const lift = [{ opacity: 0.2, transform: 'translateY(44px)' }, { opacity: 1, transform: 'none' }];
  /** What moves, how, for how long, and how it eases. @type {[string, any, number, string, any?][]} */
  const ONCE = [
    ['.cx-shot__screen', [{ transform: 'translateY(70px)' }, { transform: 'none' }], 900, OUT],
    ['.cx-day > img', [{ transform: 'scale(1.14)' }, { transform: 'none' }], 1700, OUT],
    ['.cx-stars .cx-icon', [{ opacity: 0, transform: 'scale(0.4)' }, { opacity: 1, transform: 'none' }], 520, 'cubic-bezier(0.25, 1.5, 0.4, 1)'],
    ['.cx-lift, .fl-ideas p', lift, 750, OUT],
    ['.cx-goal i', [{ transform: 'scaleX(0.2)' }, { transform: 'none' }], 1200, OUT],
    ['.fl-ideas li:nth-child(odd) h3', [{ opacity: 0.08, transform: 'translateX(-9vw) skewX(5deg)' }, { opacity: 1, transform: 'none' }], 850, OUT],
    ['.fl-ideas li:nth-child(even) h3', [{ opacity: 0.08, transform: 'translateX(9vw) skewX(-5deg)' }, { opacity: 1, transform: 'none' }], 850, OUT],
    ['.fl-slate span', [{ transform: 'rotate(-34deg)' }, { transform: 'rotate(0deg)' }], 260, 'cubic-bezier(0.6, 0, 0.9, 0.4)', { pseudoElement: '::before', fill: 'both', delay: 260 }],
  ];
  const ready = new Map();
  const here = new IntersectionObserver((rows) => rows.forEach((r) => {
    if (!r.isIntersecting) return;
    here.unobserve(r.target);
    const a = ready.get(r.target);
    if (a) a.play();
  }), { rootMargin: '0px 0px -10% 0px' });
  // Set up while they are still below the screen, so nothing is seen jumping back to where it starts.
  const near = new IntersectionObserver((rows) => rows.forEach((r) => {
    if (!r.isIntersecting) return;
    near.unobserve(r.target);
    if (r.boundingClientRect.top < innerHeight) return;
    const el = /** @type {any} */ (r.target);
    const [, frames, duration, easing, more] = ONCE.find(([q]) => el.matches(q));
    const delay = el.matches('.cx-stars .cx-icon') ? Number(getComputedStyle(el).getPropertyValue('--i') || 0) * 110 : 0;
    try {
      const a = el.animate(frames, { duration, easing, delay, fill: 'backwards', ...more });
      a.pause();
      ready.set(el, a);
      here.observe(el);
    } catch { /* it is simply there */ }
  }), { rootMargin: '0px 0px 90% 0px' });
  ONCE.forEach(([q]) => $$(q).forEach((el) => { if (!el.closest('.cx-pin')) near.observe(el); }));

  /* Along with the page. at() gets how far the top of the thing is above the bottom of the screen, how tall it is, and how
     tall the screen is, and says how far along the move is. */
  const sweep = (list, frames) => list.map((el) => { const a = el.animate(frames, { duration: 1000, fill: 'both', easing: 'linear' }); a.pause(); return a; });
  /** @type {{ el: any, moves: any[], at: (d: number, h: number, H: number) => number, now: number, seen: boolean }[]} */
  const along = [];
  const follow = (el, moves, at) => { if (moves.length) along.push({ el, moves, at, now: -1, seen: false }); };
  const span = (x, a, b) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  const left = { transform: 'translateX(-420px)' };
  const home = { transform: 'none' };
  $$('.cx-thread').forEach((el) => follow(el, sweep($$('.cx-thread__line i', el), [{ transform: 'scaleY(0)' }, home]), (d, h, H) => span(d, Math.min(h, H) * 0.5, Math.max(h, H) + Math.min(h, H) * 0.5)));
  $$('.cx-wall').forEach((el) => $$('ul', el).forEach((ul, i) => follow(el, sweep([ul], i % 2 ? [left, home] : [home, left]), (d, h, H) => span(d, 0, h + H))));
  $$('.cc-win--tall').forEach((el) => follow(el, sweep($$('img', el), [home, { transform: 'translateY(-62%)' }]), (d, h, H) => span(d, (h + H) * 0.34, h + H)));
  $$('.cx-lens__ring svg').forEach((el) => follow(el.parentElement, sweep([el], [home, { transform: 'rotate(140deg)' }]), () => span(scrollY, 0, 1600)));
  if (along.length) {
    let going = 0;
    const move = () => {
      going = 0;
      let more = false;
      for (const m of along) {
        if (!m.seen) continue;
        const r = m.el.getBoundingClientRect();
        const to = m.at(innerHeight - r.top, r.height, innerHeight);
        // A little behind the page, and always arriving
        m.now = m.now < 0 ? to : m.now + (to - m.now) * 0.3;
        if (Math.abs(to - m.now) < 0.0004) m.now = to; else more = true;
        m.moves.forEach((a) => { a.currentTime = m.now * 1000; });
      }
      if (more) go();
    };
    const go = () => { if (!going) going = requestAnimationFrame(move); };
    const eye = new IntersectionObserver((rows) => {
      rows.forEach((r) => along.forEach((m) => { if (m.el === r.target) { m.seen = r.isIntersecting; if (!m.seen) m.now = -1; } }));
      go();
    }, { rootMargin: '20% 0px' });
    new Set(along.map((m) => m.el)).forEach((el) => eye.observe(el));
    addEventListener('scroll', go, { passive: true });
    addEventListener('resize', go);
  }
}

/* ——— The story: Flare walks down the line and stops at each part ——— */
$$('[data-walk]').forEach((el) => {
  const thread = el.closest('.cx-thread');
  const stops = $$('[data-stop]', thread);
  let last = scrollY;
  let still = 0;
  let at = null;
  const look = () => {
    const mid = innerHeight * 0.5;
    let best = null;
    let gap = innerHeight * 0.3;
    for (const s of stops) { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < gap) { gap = d; best = s; } }
    const moving = Math.abs(scrollY - last) > 1.5;
    last = scrollY;
    const here = best && (gap < innerHeight * 0.2 || !moving) ? best : null;
    const points = here && here.dataset.stop.startsWith('point');
    // Points at the picture that goes with this step, whichever side it is on.
    if (el.cueStage && points && here !== at) el.cueStage.aim($('.cx-shot', here));
    if (el.cueStage && !points) el.cueStage.pose(here ? here.dataset.stop : moving ? 'stroll' : 'stand');
    at = here;
    stops.forEach((s) => s.classList.toggle('is-now', s === best));
  };
  addEventListener('scroll', () => { if (!still) still = requestAnimationFrame(() => { still = 0; look(); }); clearTimeout(el.cxT); el.cxT = setTimeout(look, 160); }, { passive: true });
  el.addEventListener('cue:live', () => { at = null; look(); }, { once: true });
});

/* ——— One big thing, and buttons to pick which ——— */
$$('[data-view]').forEach((box) => {
  const items = [...$('.cx-view__stage', box).children];
  const picks = $$('.cx-view__picks button', box);
  const go = (n) => {
    meet(n);
    items.forEach((el, i) => { el.classList.toggle('is-on', i === n); el.inert = i !== n; });
    picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  };
  // A photo is not loaded before somebody goes for it. Its own small button stands in for it until then.
  const meet = (n) => {
    const img = $('img[data-full]', items[n]);
    const small = picks[n] && $('img', picks[n]);
    if (img && small && !items[n].classList.contains('is-met')) img.style.background = `url("${small.currentSrc || small.src}") center / cover`;
    items[n].classList.add('is-met');
  };
  // A photo at this size comes from the full-size file, not the small copy. It loads once somebody picks it, and the small one stays up until it is ready.
  const full = (el) => {
    const img = $('img[data-full]', el);
    if (!img || (navigator.connection && navigator.connection.saveData)) return;
    const url = (el.clientWidth * devicePixelRatio <= 1700 && img.dataset.fullM) || img.dataset.full; // as much as this screen can show
    delete img.dataset.full;
    const big = new Image();
    big.src = url;
    big.decode().then(() => { img.decoding = 'sync'; img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.src = url; }).catch(() => {});
  };
  picks.forEach((b, i) => { b.addEventListener('click', () => { go(i); full(items[i]); }); b.addEventListener('pointerenter', () => meet(i)); });
  if ($('[data-full]', box) && innerWidth > 760) new IntersectionObserver((seen, eye) => { if (seen.some((e) => e.isIntersecting)) { eye.disconnect(); full(items[0]); } }).observe(box);
  // A sideways swipe on the picture goes to the next one.
  let x = null;
  let y = 0;
  const stage = $('.cx-view__stage', box);
  stage.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x === null) return;
    const dx = e.changedTouches[0].clientX - x;
    if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(e.changedTouches[0].clientY - y)) { const n = (items.findIndex((el) => el.classList.contains('is-on')) + (dx < 0 ? 1 : items.length - 1)) % items.length; go(n); full(items[n]); }
    x = null;
  }, { passive: true });
  go(0);
});

/* ——— Questions: opening one closes the one before it ——— */
$$('.cx-faq').forEach((list) => {
  const all = $$('details', list);
  // The shared name attribute already does this in newer browsers. This covers the rest.
  all.forEach((d) => d.addEventListener('toggle', () => { if (d.open) all.forEach((o) => { if (o !== d) o.open = false; }); }));
});

/* ——— Films: a picture until you press play ——— */
$$('[data-film]').forEach((b) => b.addEventListener('click', () => {
  const f = document.createElement('iframe');
  const box = b.parentElement;
  const room = box.closest('[data-scene="room"]');
  f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.film}?rel=0&playsinline=1&autoplay=1${b.dataset.start ? `&start=${b.dataset.start}` : ''}${room ? `&enablejsapi=1&origin=${encodeURIComponent(location.origin)}` : ''}`;
  f.title = b.dataset.title || 'Film';
  f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen = true;
  if (room) hear(f, room);
  box.append(f);
  b.remove();
  f.focus();
}));
/** Hears whether a YouTube player is playing, and how far along it is, so the room around it can follow. */
function hear(f, room) {
  const FROM = 'https://www.youtube-nocookie.com';
  const film = { state: 'loading', at: 0, of: 0 };
  let answered = false;
  const share = () => room.dispatchEvent(new CustomEvent('cf:film', { detail: { ...film } }));
  const send = (m) => { if (f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ id: 'cf-room', channel: 'widget', ...m }), FROM); };
  addEventListener('message', (e) => {
    if (e.source !== f.contentWindow || e.origin !== FROM) return;
    let m = null;
    try { m = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch { return; }
    if (!m || !m.event) return;
    const info = m.info && typeof m.info === 'object' ? m.info : {};
    const code = m.event === 'onStateChange' && typeof m.info === 'number' ? m.info : info.playerState;
    if (typeof info.currentTime === 'number') film.at = info.currentTime;
    if (typeof info.duration === 'number') film.of = info.duration;
    if (typeof code === 'number') answered = true;
    const state = code === 1 ? 'playing' : code === 2 ? 'paused' : code === 0 ? 'ended' : film.state;
    if (state !== film.state || (state === 'playing' && film.of)) { film.state = state; share(); }
  });
  f.addEventListener('load', () => {
    send({ event: 'listening' });
    send({ event: 'command', func: 'addEventListener', args: ['onStateChange'] });
    // Some browsers keep the player from answering. It was asked to play, so the lights go down either way.
    setTimeout(() => { if (!answered) { film.state = 'playing'; share(); } }, 2500);
  });
}
/* Our own video. Every button for it plays the same one, and the play button on the picture steps aside. */
$$('[data-reel]').forEach((b) => b.addEventListener('click', () => {
  const box = b.dataset.reel ? $(`#${b.dataset.reel}`) : b.parentElement;
  const v = $('video', box);
  const face = $('button', box);
  v.controls = true;
  v.muted = false;
  if (v.ended) v.currentTime = 0;
  const go = v.play();
  if (go) go.catch(() => { /* the player's own button is there */ });
  if (face) face.remove();
  v.focus({ preventScroll: true });
  const r = box.getBoundingClientRect();
  if (r.top < 60 || r.bottom > innerHeight) box.scrollIntoView({ block: 'center', behavior: calm.matches ? 'auto' : 'smooth' });
}));

/* ——— Flare the guide ——— */
const DRAFT = 'cf-spb-draft-v1';
const PICKS = [
  ['party-popper', 'Event', '/pricing?q=event#serviceBuilder'],
  ['video', 'Video', '/pricing?category=videography#serviceBuilder'],
  ['camera', 'Photos', '/pricing?category=photography#serviceBuilder'],
  ['mic', 'Podcast', '/pricing?q=podcast#serviceBuilder'],
  ['monitor', 'Website', '/pricing?category=website#serviceBuilder'],
  ['printer', 'Print booth', '/pricing?category=printing#serviceBuilder'],
];
const PLACES = [
  ['clapperboard', 'See our work', 'Films, photos and live websites', '/portfolio'],
  ['layout-grid', 'What we make', 'Every service in one place', '/services'],
  ['tags', 'Prices', 'Build a package and see the total', '/pricing'],
  ['blocks', 'Websites and systems', 'Seven live platforms we built', '/systems'],
  ['message-circle', 'Ask a question', 'A person writes back in 24 hours', '/contact'],
  ['users', 'Join the crew', 'Camera, edit and creator jobs', '/careers'],
  ['book-open', 'Read the blog', 'Prices, gear and how we work', '/blog'],
  ['id-card', 'Meet Cody', 'The person behind the camera', '/resume'],
  ['smile-plus', 'Get a brand and a character', 'Like me, but made of what you do', '/branding'],
  ['aperture', 'Meet Flare', 'That’s me! See what I can do', '/flare'],
];
const SAYS = {
  '/': 'Need a hand?', '/services': 'Not sure? Ask me.', '/portfolio': 'Want one like this?', '/systems': 'Need a site?', '/branding': 'Want a friend like me?', '/pricing': 'Stuck? Tap me.', '/contact': 'Want a price first?', '/careers': 'Lost? Tap me.', '/checkout': 'Need help?',
};
function saved() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
    if (!d || !Array.isArray(d.services) || !d.services.length || Date.now() - (d.savedAt || 0) > 7 * 864e5) return null;
    return { count: d.services.length, total: d.services.reduce((n, s) => n + (Number(s.price) || 0) * (Number(s.quantity) || 1), 0) };
  } catch { return null; }
}
const tell = (action, more2) => window.dispatchEvent(new CustomEvent('cf:spb', { detail: { action, path, ...more2 } }));

function guide() {
  if (/^\/(admin|backend|user-portal|contract|resume-|service-builder-iframe|embed-code)/.test(path) || !$('.cx-foot')) return null;
  const box = document.createElement('aside');
  box.className = 'cx-guide';
  box.setAttribute('aria-label', 'Flare, your guide');
  box.innerHTML = `
    <span class="cx-guide__tag" role="status"></span>
    <button class="cx-guide__btn" type="button" aria-expanded="false" aria-controls="cx-guide-panel">
      <span class="cx-hide">Ask Flare where to go</span>
      <span class="cx-cue" data-cue="wave" data-cue-frame="guide" data-cue-touch="off" data-cue-shadow="0"><img src="/assets/flare/guide.webp" alt="Flare, a little golden film-set creature, waving" width="330" height="357" loading="lazy" decoding="async"></span>
    </button>
    <div class="cx-guide__panel" id="cx-guide-panel" role="dialog" aria-labelledby="cx-guide-title">
      <button class="cx-guide__close" type="button">${icon('x')}<span class="cx-hide">Close</span></button>
      <div class="cx-guide__top"><div><h2 id="cx-guide-title">Where to?</h2><p>I’m Flare. Pick a spot and I’ll take you there.</p></div>
        <div class="cx-cue" data-cue="pointD" data-aim=".cx-guide__picks" data-cue-frame="full" data-cue-touch="off" data-cue-shadow="0"><img src="/assets/flare/guide-point.webp" alt="Flare pointing down at the list" width="368" height="372" loading="lazy" decoding="async"></div></div>
      <div class="cx-guide__body"></div>
      <div class="cx-guide__dress"${lite() ? ' hidden' : ''}>
        <p id="cx-dress">Dress Flare</p>
        <div role="group" aria-labelledby="cx-dress">${[['cream', 'Cream'], ['black', 'Black'], ['gold', 'Gold'], ['carpet', 'Red carpet']].map(([k, n]) => `<button type="button" class="is-${k}" data-jacket="${k}"><span class="cx-hide">${n} jacket</span></button>`).join('')}<button type="button" data-shades>${icon('glasses')}<span>Shades</span></button><button type="button" data-rest>${icon('moon')}<span>Rest</span></button></div>
      </div>
      <div class="cx-guide__talk"><a class="cx-btn cx-btn--sm cx-btn--quiet" href="tel:+14704202169">${icon('phone')} Call us</a><a class="cx-btn cx-btn--sm cx-btn--ink" href="/contact">${icon('mail')} Write to us</a></div>
    </div>`;
  document.body.append(box);
  const btn = $('.cx-guide__btn', box);
  const panel = $('.cx-guide__panel', box);
  const tag = $('.cx-guide__tag', box);
  const small = $('.cx-cue', btn);
  panel.inert = true;

  const fill = () => {
    const d = saved();
    $('.cx-guide__body', box).innerHTML = `
      ${d ? `<div class="cx-guide__saved"><span><b>Your package is saved</b><small>${d.count} ${d.count === 1 ? 'service' : 'services'}, $${d.total.toLocaleString()}</small></span><a class="cx-btn cx-btn--sm" href="/pricing#serviceBuilder">Finish it</a></div>` : ''}
      <p class="cx-guide__ask">What do you need?</p>
      <ul class="cx-guide__picks">${PICKS.map(([i, t, h]) => `<li><a href="${h}">${icon(i)}<b>${t}</b></a></li>`).join('')}</ul>
      <p class="cx-guide__ask">Or go look around</p>
      <ul class="cx-guide__list">${PLACES.filter((p) => p[3] !== path).map(([i, t, s, h]) => `<li><a href="${h}${h === '/blog' ? '/' : ''}"><span>${icon(i)}</span><span><b>${t}</b><small>${s}</small></span>${icon('arrow-right')}</a></li>`).join('')}</ul>`;
  };
  const isOpen = () => box.classList.contains('is-open');
  const open = (yes) => {
    if (yes) { fill(); hush(); }
    box.classList.toggle('is-open', yes);
    panel.inert = !yes;
    btn.setAttribute('aria-expanded', String(yes));
    // Nobody sees him while the panel is shut
    const inside = $('.cx-guide__top .cx-cue', box);
    clearTimeout(inside.cxT);
    if (!yes) inside.cxT = setTimeout(() => park(inside), 450);
    if (yes) { if (!lite()) live(inside); $('.cx-guide__close', box).focus({ preventScroll: true }); tell('guide_open'); }
  };
  btn.addEventListener('click', () => open(true));
  $('.cx-guide__close', box).addEventListener('click', () => { open(false); btn.focus({ preventScroll: true }); });
  document.addEventListener('pointerdown', (e) => { if (isOpen() && !box.contains(/** @type {Node} */ (e.target))) open(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { open(false); btn.focus({ preventScroll: true }); } });
  panel.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { tell('guide_click', { href: a.getAttribute('href') }); open(false); } });
  // Any page can open it: <button data-guide>
  document.addEventListener('click', (e) => { if (e.target.closest('[data-guide]')) { e.preventDefault(); box.classList.add('is-here'); open(true); } });

  // Steps aside while a bigger Flare is on screen, so there is only ever one of them.
  let past = false;
  let first = true;
  const big = new Set();
  const place = () => {
    const here = past && !big.size;
    if (isOpen()) return;
    const was = box.classList.contains('is-here');
    box.classList.toggle('is-here', here);
    if (here && !was) {
      if (!lite()) live(small).then((s) => s && !outfit().rest && s.hop(0.7));
      if (first) { first = false; const d = saved(); setTimeout(() => say(d ? `Your package is saved: $${d.total.toLocaleString()}` : SAYS[path] || 'Need a hand?'), 900); }
    }
    if (!here) hush();
  };
  const io = new IntersectionObserver((rows) => { rows.forEach((r) => { if (r.isIntersecting) big.add(r.target); else big.delete(r.target); }); place(); }, { threshold: 0.3 });
  cues.forEach((el) => { if (!el.closest('.cx-menu')) io.observe(el); });
  $$('[data-own-corner]').forEach((el) => io.observe(el)); // something else has a button in that corner
  const watch = () => { const p = scrollY > innerHeight * 0.45 || document.body.scrollTop > 300; if (p !== past) { past = p; place(); } };
  addEventListener('scroll', watch, { passive: true, capture: true });
  watch();
  setTimeout(() => { past = true; place(); }, 12000);

  // Says a few short things on the way down, never more than three.
  let said = 0;
  /** @type {any} */
  let quiet = 0;
  function hush() { clearTimeout(quiet); box.classList.remove('is-saying'); }
  function say(words, pose) {
    if (isOpen() || !box.classList.contains('is-here') || said >= 3 || outfit().rest) return;
    said += 1;
    tag.textContent = words;
    box.classList.add('is-saying');
    if (small.cueStage) small.cueStage.pose(pose || 'wave', 2600);
    clearTimeout(quiet);
    quiet = setTimeout(hush, 4600);
  }
  const lines = new IntersectionObserver((rows) => rows.forEach((r) => { if (r.isIntersecting && box.classList.contains('is-here') && !box.classList.contains('is-saying')) { lines.unobserve(r.target); say(r.target.dataset.say, r.target.dataset.sayPose); } }), { rootMargin: '-45% 0px -45% 0px' });
  $$('[data-say]').forEach((el) => lines.observe(el));

  /* Make Flare yours */
  const paint = () => {
    const o = outfit();
    $$('[data-jacket]', box).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.jacket === o.jacket)));
    $('[data-shades]', box).setAttribute('aria-pressed', String(o.shades));
    $('[data-rest]', box).setAttribute('aria-pressed', String(o.rest));
    small.dataset.cue = o.rest ? 'sleep' : 'wave';
    if (small.cueStage) small.cueStage.pose(small.dataset.cue);
  };
  $('.cx-guide__dress', box).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const top = $('.cx-guide__top .cx-cue', box).cueStage;
    if (b.dataset.jacket) { dress({ jacket: b.dataset.jacket }); if (top) { top.spin -= Math.PI * 2; top.pose('proud', 1500); } }
    else if (b.hasAttribute('data-shades')) { const on = !outfit().shades; dress({ shades: on }); if (top) top.pose(on ? 'proud' : 'thumbs', 1500); }
    else { const on = !outfit().rest; dress({ rest: on }); if (top) { if (on) top.pose('sleep', 1700); else { top.pose('cheer', 1500); } } }
  });
  document.addEventListener('cf:look', paint);
  paint();

  return {
    box,
    stage: () => small,
    /** The opening ends in this corner on pages with no big Flare on screen. */
    arrive() { past = true; btn.style.transition = 'none'; place(); setTimeout(() => { btn.style.transition = ''; }, 60); },
  };
}
const corner = guide();

/* ——— Flare notices: a form being filled in, something sent, something missing, nobody around ——— */
/** The Flare that should react to something: the one beside it, the big one on screen, or the one in the corner. */
function flareNear(el) {
  const scene = el && el.closest && el.closest('[data-cue-scene], section, .modal-overlay');
  // The one in the homepage film has a part to play and takes no other direction.
  const onScreen = (c) => { const r = c.getBoundingClientRect(); return c.cueStage && !c.hasAttribute('data-star') && r.width > 1 && r.bottom > 60 && r.top < innerHeight - 60; };
  const pick = (scene && $$('.cx-cue[data-cue]', scene).find(onScreen)) || cues.find((c) => !c.closest('.cx-menu') && onScreen(c)) || (corner && corner.box.classList.contains('is-here') && corner.stage());
  return pick && pick.cueStage && !(corner && pick === corner.stage() && outfit().rest) ? pick.cueStage : null;
}
function feel(el, name, hold) {
  const s = flareNear(el);
  // The one holding up a total or a day rate keeps holding it.
  if (!s || (s.home === 'slate' && s.el.matches('[data-cue-total], [data-cue-rate]') && name === 'listen')) return null;
  s.pose(name, hold);
  return s;
}
const field = 'input:not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=hidden]):not([type=range]), textarea, select';
let oopsAt = 0;
// The browser jumps to the empty box right after a miss. Flare finishes the oops first.
document.addEventListener('focusin', (e) => { if (e.target.matches(field) && Date.now() - oopsAt > 600) feel(e.target, 'listen', 5000); });
document.addEventListener('input', (e) => { if (e.target.matches(field)) feel(e.target, 'listen', 2600); });
document.addEventListener('invalid', (e) => { if (Date.now() - oopsAt > 900) { oopsAt = Date.now(); feel(e.target, 'oops', 2600); } }, true);
document.addEventListener('cf:work', (e) => feel(e.target, 'work', 30000));
document.addEventListener('cf:oops', (e) => feel(e.target, 'oops', 3200));
document.addEventListener('cf:none', (e) => feel(e.target, 'shrug', 3200));
document.addEventListener('cf:sent', (e) => { const s = feel(e.target, 'cheer', 4200); if (s) s.hop(1); });

let dozing = null;
/** @type {any} */
let quietT = 0;
const stir = () => {
  clearTimeout(quietT);
  if (dozing) { const s = dozing; dozing = null; s.pose('stand', 900); s.hop(0.9); }
  quietT = setTimeout(() => { if (document.hidden || root.classList.contains('cx-opening')) return; const s = flareNear(null); if (s) { dozing = s; s.pose('sleep', 6e5); } }, 45000);
};
if (!lite()) { ['pointermove', 'pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((n) => addEventListener(n, stir, { passive: true })); stir(); }

/* ——— Meet Flare: a button for everything Flare does. Each part with data-meet directs the Flare standing in it. ——— */
$$('[data-meet]').forEach((page) => {
  const el = $('.cx-cue[data-cue]', page);
  const img = $('img', el);
  const press = (attr, on) => $$(`[${attr}]`, page).forEach((b) => b.setAttribute('aria-pressed', String(on(b))));
  // The part with the jackets has a picture of every outfit, for when there is no 3D to dress.
  const wardrobe = page.dataset.meet === 'wear';
  page.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const s = el.cueStage;
    const act = b.dataset.do;
    if (act) {
      const once = act === 'snap' || act === 'spin';
      if (!wardrobe) press('data-do', (x) => x === b);
      if (!s && wardrobe) return;
      if (!s) { img.src = `/assets/flare/${once ? 'proud' : act}.webp`; return; }
      if (once) { s.pose('stand'); if (act === 'snap') setTimeout(() => s.snap(), 180); else { s.spin -= Math.PI * 2; s.hop(1); } } else { s.pose(act); if (act !== 'sleep' && act !== 'walk') s.hop(0.35); }
    } else if (b.dataset.jacket) { dress({ jacket: b.dataset.jacket }); if (s) { s.spin -= Math.PI * 2; } }
    else if (b.hasAttribute('data-shades')) dress({ shades: !outfit().shades });
  });
  const paint = () => { const o = outfit(); if (wardrobe && !el.cueStage) img.src = `/assets/premiere/${o.jacket}${o.shades ? '-shades' : ''}.webp`; press('data-jacket', (b) => b.dataset.jacket === o.jacket); press('data-shades', () => o.shades); };
  document.addEventListener('cf:look', paint);
  paint();
});
/* ——— What he is made of. The flight case does this itself when it can; without it, Flare still acts out each piece. ——— */
$$('.fl-gear').forEach((list) => {
  const page = list.closest('section');
  const el = $('.cx-cue[data-cue]', page);
  const DOES = { shutter: 'sleep', mic: 'listen', play: 'cheer', focus: 'proud', tape: 'work', clapper: 'slate' };
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-gear]');
    if (!b || page.classList.contains('is-live')) return;
    $$('[data-gear]', list).forEach((x) => { x.setAttribute('aria-pressed', String(x === b)); x.closest('li').classList.toggle('is-on', x === b); });
    const act = DOES[b.dataset.gear];
    if (!el.cueStage) { $('img', el).src = `/assets/flare/${act}.webp`; return; }
    if (b.dataset.gear === 'focus') el.cueStage.snap(); else el.cueStage.pose(act, act === 'sleep' ? 1800 : 3000);
    if (act === 'slate') setTimeout(() => el.cueStage.clap(), 900);
  });
});
$$('[data-replay]').forEach((b) => b.addEventListener('click', () => { scrollTo(0, 0); location.reload(); }));

/* ——— The opening. The line in <head> decides if this visit gets it (scripts/site/chrome.mjs). ——— */
if (root.classList.contains('cx-opening')) {
  import(/* cf:open */'/js/open.js?v=325ee52e'/* /cf:open */)
    .then((m) => m.open({ iris, live, lite, calm, corner, resting: outfit().rest }))
    .catch(() => { root.classList.remove('cx-opening'); document.dispatchEvent(new CustomEvent('cf:opened')); });
}
