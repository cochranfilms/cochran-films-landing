/**
 * What every page of cochranfilms.com runs: the menu, the opening aperture, Cue's stages, and Cue the guide.
 * Nothing on a page depends on this file to be readable. Styles: /css/cf-chrome.css and /css/cf.css.
 */
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const path = (location.pathname.replace(/\.html$/, '').replace(/\/index$/, '/').replace(/(.)\/$/, '$1')) || '/';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
root.classList.add('cx-js');

/* Stamped in by scripts/site/chrome.mjs from the names used below. */
const ICONS = /* cf:icons */{ 'arrow-right': '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>', 'blocks': '<path d="M10 22V7a1 1 0 0 0-1-1H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5a1 1 0 0 0-1-1H2"/><rect x="14" y="2" width="8" height="8" rx="1"/>', 'book-open': '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>', 'camera': '<path d="M13.997 4a2 2 0 0 1 1.76 1.05l.486.9A2 2 0 0 0 18.003 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h1.997a2 2 0 0 0 1.759-1.048l.489-.904A2 2 0 0 1 10.004 4z"/><circle cx="12" cy="13" r="3"/>', 'clapperboard': '<path d="m12.296 3.464 3.02 3.956"/><path d="M20.2 6 3 11l-.9-2.4c-.3-1.1.3-2.2 1.3-2.5l13.5-4c1.1-.3 2.2.3 2.5 1.3z"/><path d="M3 11h18v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="m6.18 5.276 3.1 3.899"/>', 'id-card': '<path d="M13 19a4 4 0 0 0-8 0"/><path d="M16 10h2"/><path d="M16 14h2"/><circle cx="9" cy="12" r="3"/><rect x="2" y="5" width="20" height="14" rx="2"/>', 'layout-grid': '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>', 'mail': '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>', 'message-circle': '<path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/>', 'mic': '<path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/>', 'monitor': '<rect width="20" height="14" x="2" y="3" rx="2"/><line x1="8" x2="16" y1="21" y2="21"/><line x1="12" x2="12" y1="17" y2="21"/>', 'party-popper': '<path d="M10 2.015a3 3 0 0 1 .836 3.216"/><path d="M14.53 8.849c0-.798.37-1.596 1.755-1.596 1.126 0 1.855-.515 1.855-1.684C18.153 2.948 20.6 2 22 2"/><path d="M15 2h.01"/><path d="M21 16h.01"/><path d="M22 11.764a3 3 0 0 0-4.246.247"/><path d="M22 7h.01"/><path d="M3.828 15.828 8.13 20.13"/><path d="m5.46 11.462 7.001 7"/><path d="M6 3h.01"/><path d="M6.591 8.465a1 1 0 0 1 1.585-.249l7.595 7.454a1 1 0 0 1-.341 1.646l-12.134 4.68A1 1 0 0 1 2 20.713L6.54 8.579z"/>', 'phone': '<path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/>', 'printer': '<path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6"/><rect x="6" y="14" width="12" height="8" rx="1"/>', 'tags': '<path d="M13.172 2a2 2 0 0 1 1.414.586l6.71 6.71a2.4 2.4 0 0 1 0 3.408l-4.592 4.592a2.4 2.4 0 0 1-3.408 0l-6.71-6.71A2 2 0 0 1 6 9.172V3a1 1 0 0 1 1-1z"/><path d="M2 7v6.172a2 2 0 0 0 .586 1.414l6.71 6.71a2.4 2.4 0 0 0 3.191.193"/><circle cx="10.5" cy="6.5" r=".5" fill="currentColor"/>', 'users': '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>', 'video': '<path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5"/><rect x="2" y="6" width="14" height="12" rx="2"/>', 'x': '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>' }/* /cf:icons */;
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
    if (open) wake(menu);
  };
  toggle.addEventListener('click', () => set(!menu.classList.contains('is-open')));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) set(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.classList.contains('is-open')) { set(false); toggle.focus(); } });
  matchMedia('(min-width: 1041px)').addEventListener('change', (e) => { if (e.matches) set(false); });
}
const more = $('.cx-nav details');
if (more) {
  document.addEventListener('click', (e) => { if (!more.contains(e.target)) more.open = false; });
  more.addEventListener('keydown', (e) => { if (e.key === 'Escape') { more.open = false; $('summary', more).focus(); } });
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
      b.setAttribute('d', `M${f(P[i])}L${f(P[i + 1])}L${f(Q[i + 1])}A${R} ${R} 0 0 0 ${f(Q[i])}Z`);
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
  el.cxIris = { snap: () => to(0.04, 130, quick).then(() => to(rest, 640, back)) };
  set(calm.matches ? rest : 0.02);
  el.classList.add('is-ready');
  if (!calm.matches) {
    let seen = false;
    new IntersectionObserver((rows, io) => { if (!seen && rows.some((r) => r.isIntersecting)) { seen = true; io.disconnect(); setTimeout(() => to(rest, 1150, back), 140); } }, { threshold: 0.2 }).observe(el);
  }
}
$$('[data-iris]').forEach(iris);

/* ——— Cue's stages ——— */
const cues = $$('.cx-cue[data-cue]');
let loaded = null;
const lite = () => calm.matches || (navigator.connection && navigator.connection.saveData);
function load() {
  if (!loaded) loaded = import(/* cf:cue */'/js/cue.js?v=e47e985f'/* /cf:cue */).then(() => window.CFCue).catch(() => null);
  return loaded;
}
function live(el) { return load().then((cue) => (cue ? cue.mount(el) : null)); }
/** Bring to life every Cue inside something that was hidden until now. */
function wake(el) { if (!lite()) $$('.cx-cue[data-cue]', el).forEach(live); }
if (!lite()) {
  const near = new IntersectionObserver((rows) => rows.forEach((r) => { if (r.isIntersecting) { near.unobserve(r.target); live(r.target); } }), { rootMargin: '300px' });
  const start = () => (window.requestIdleCallback || ((f) => setTimeout(f, 200)))(() => cues.forEach((el) => { if (!el.closest('.cx-menu')) near.observe(el); }), { timeout: 1200 });
  if (document.readyState === 'complete') start(); else addEventListener('load', start);
}
/* A clap of the board snaps the aperture behind it. */
document.addEventListener('cue:clap', (e) => { const i = e.target.closest('[data-cue-scene]') && $('[data-iris]', e.target.closest('[data-cue-scene]')); if (i && i.cxIris) i.cxIris.snap(); });
document.addEventListener('cue:tap', (e) => {
  const el = e.target;
  const boards = (el.dataset.cueBoards || '').split('||').filter(Boolean);
  if (!boards.length || !el.cueStage) return;
  el.cxBoard = ((el.cxBoard || 0) + 1) % boards.length;
  setTimeout(() => el.cueStage && el.cueStage.setSlate(boards[el.cxBoard]), 260);
});
/* A note went out: Cue cheers. */
document.addEventListener('cf:sent', (e) => {
  const scene = e.target.closest('[data-cue-scene]');
  const el = scene && $('[data-cue-sent]', scene);
  if (el && el.cueStage) el.cueStage.pose('cheer', 4200);
});
/* Links that Cue points at. */
$$('[data-point]').forEach((a) => {
  const point = () => {
    const scene = a.closest('[data-cue-scene]');
    const el = scene && $('.cx-cue[data-cue]', scene);
    if (el && el.cueStage) el.cueStage.pose(a.dataset.point, 2200);
  };
  a.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') point(); });
  a.addEventListener('focus', point);
});
/* The hero board claps itself once, so people know it can. */
$$('.cx-cue[data-cue="slate"][data-cue-clap]').forEach((el) => el.addEventListener('cue:live', () => setTimeout(() => el.cueStage && el.cueStage.clap(), Number(el.dataset.cueClap) || 2200), { once: true }));

/* On the pricing page Cue holds up the total, and claps when it changes. */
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

/* ——— The story: Cue walks down the line and stops at each part ——— */
$$('[data-walk]').forEach((el) => {
  const thread = el.closest('.cx-thread');
  const stops = $$('[data-stop]', thread);
  let last = scrollY;
  let still = 0;
  const look = () => {
    const mid = innerHeight * 0.5;
    let best = null;
    let gap = innerHeight * 0.3;
    for (const s of stops) { const r = s.getBoundingClientRect(); const d = Math.abs(r.top + r.height / 2 - mid); if (d < gap) { gap = d; best = s; } }
    const moving = Math.abs(scrollY - last) > 1.5;
    last = scrollY;
    if (el.cueStage) el.cueStage.pose(best && gap < innerHeight * 0.2 ? best.dataset.stop : moving ? 'stroll' : best ? best.dataset.stop : 'stand');
    stops.forEach((s) => s.classList.toggle('is-now', s === best));
  };
  addEventListener('scroll', () => { if (!still) still = requestAnimationFrame(() => { still = 0; look(); }); clearTimeout(el.cxT); el.cxT = setTimeout(look, 160); }, { passive: true });
  el.addEventListener('cue:live', look, { once: true });
});

/* ——— One big thing, and buttons to pick which ——— */
$$('[data-view]').forEach((box) => {
  const items = [...$('.cx-view__stage', box).children];
  const picks = $$('.cx-view__picks button', box);
  const go = (n) => {
    items.forEach((el, i) => { el.classList.toggle('is-on', i === n); el.inert = i !== n; });
    picks.forEach((b, i) => b.setAttribute('aria-pressed', String(i === n)));
  };
  picks.forEach((b, i) => b.addEventListener('click', () => go(i)));
  // A sideways swipe on the picture goes to the next one.
  let x = null;
  let y = 0;
  const stage = $('.cx-view__stage', box);
  stage.addEventListener('touchstart', (e) => { x = e.touches[0].clientX; y = e.touches[0].clientY; }, { passive: true });
  stage.addEventListener('touchend', (e) => {
    if (x === null) return;
    const dx = e.changedTouches[0].clientX - x;
    if (Math.abs(dx) > 46 && Math.abs(dx) > 1.6 * Math.abs(e.changedTouches[0].clientY - y)) go((items.findIndex((el) => el.classList.contains('is-on')) + (dx < 0 ? 1 : items.length - 1)) % items.length);
    x = null;
  }, { passive: true });
  go(0);
});

/* ——— Films: a picture until you press play ——— */
$$('[data-film]').forEach((b) => b.addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = `https://www.youtube-nocookie.com/embed/${b.dataset.film}?rel=0&playsinline=1&autoplay=1${b.dataset.start ? `&start=${b.dataset.start}` : ''}`;
  f.title = b.dataset.title || 'Film';
  f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
  f.allowFullscreen = true;
  b.parentElement.append(f);
  b.remove();
  f.focus();
}));
$$('[data-reel]').forEach((b) => b.addEventListener('click', () => {
  const v = $('video', b.parentElement);
  v.controls = true;
  v.muted = false;
  v.play();
  b.remove();
}));

/* ——— Cue the guide ——— */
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
];
const SAYS = {
  '/': 'Need a hand?', '/services': 'Not sure? Ask me.', '/portfolio': 'Want one like this?', '/systems': 'Need a site?', '/pricing': 'Stuck? Tap me.', '/contact': 'Want a price first?', '/careers': 'Lost? Tap me.', '/checkout': 'Need help?',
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
  if (/^\/(admin|backend|user-portal|contract|resume-|service-builder-iframe|embed-code)/.test(path) || !$('.cx-foot')) return;
  const box = document.createElement('aside');
  box.className = 'cx-guide';
  box.setAttribute('aria-label', 'Cue, your guide');
  box.innerHTML = `
    <span class="cx-guide__tag" role="status"></span>
    <button class="cx-guide__btn" type="button" aria-expanded="false" aria-controls="cx-guide-panel">
      <span class="cx-hide">Ask Cue where to go</span>
      <span class="cx-cue" data-cue="wave" data-cue-frame="guide" data-cue-touch="off" data-cue-shadow="0"><img src="/assets/cue/guide.webp" alt="Cue, a small film camera with arms and legs, waving" width="330" height="357" loading="lazy" decoding="async"></span>
    </button>
    <div class="cx-guide__panel" id="cx-guide-panel" role="dialog" aria-labelledby="cx-guide-title">
      <button class="cx-guide__close" type="button">${icon('x')}<span class="cx-hide">Close</span></button>
      <div class="cx-guide__top"><div><h2 id="cx-guide-title">Where to?</h2><p>I’m Cue. Pick a spot and I’ll take you there.</p></div>
        <div class="cx-cue" data-cue="pointD" data-cue-frame="bust" data-cue-touch="off" data-cue-shadow="0"><img src="/assets/cue/guide-point.webp" alt="Cue pointing down at the list" width="368" height="372" loading="lazy" decoding="async"></div></div>
      <div class="cx-guide__body"></div>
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
    if (yes) { if (!lite()) live($('.cx-guide__top .cx-cue', box)); $('.cx-guide__close', box).focus({ preventScroll: true }); tell('guide_open'); }
  };
  btn.addEventListener('click', () => open(true));
  $('.cx-guide__close', box).addEventListener('click', () => { open(false); btn.focus({ preventScroll: true }); });
  document.addEventListener('pointerdown', (e) => { if (isOpen() && !box.contains(e.target)) open(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && isOpen()) { open(false); btn.focus({ preventScroll: true }); } });
  panel.addEventListener('click', (e) => { const a = e.target.closest('a'); if (a) { tell('guide_click', { href: a.getAttribute('href') }); open(false); } });
  panel.addEventListener('pointerover', (e) => { const s = $('.cx-guide__top .cx-cue', box).cueStage; if (s && e.target.closest('a')) s.pose('thumbs', 1100); });
  // Any page can open it: <button data-guide>
  document.addEventListener('click', (e) => { if (e.target.closest('[data-guide]')) { e.preventDefault(); box.classList.add('is-here'); open(true); } });

  // Steps aside while a bigger Cue is on screen, so there is only ever one of them.
  let past = false;
  let first = true;
  const big = new Set();
  const place = () => {
    const here = past && !big.size;
    if (isOpen()) return;
    const was = box.classList.contains('is-here');
    box.classList.toggle('is-here', here);
    if (here && !was) {
      if (!lite()) live(small).then((s) => s && s.hop(0.7));
      if (first) { first = false; const d = saved(); setTimeout(() => say(d ? `Your package is saved: $${d.total.toLocaleString()}` : SAYS[path] || 'Need a hand?'), 900); }
    }
    if (!here) hush();
  };
  const io = new IntersectionObserver((rows) => { rows.forEach((r) => { if (r.isIntersecting) big.add(r.target); else big.delete(r.target); }); place(); }, { threshold: 0.3 });
  cues.forEach((el) => { if (!el.closest('.cx-menu')) io.observe(el); });
  const watch = () => { const p = scrollY > innerHeight * 0.45 || document.body.scrollTop > 300; if (p !== past) { past = p; place(); } };
  addEventListener('scroll', watch, { passive: true, capture: true });
  watch();
  setTimeout(() => { past = true; place(); }, 9000);

  // Says a few short things on the way down, never more than three.
  let said = 0;
  let quiet = 0;
  function hush() { clearTimeout(quiet); box.classList.remove('is-saying'); }
  function say(words, pose) {
    if (isOpen() || !box.classList.contains('is-here') || said >= 3) return;
    said += 1;
    tag.textContent = words;
    box.classList.add('is-saying');
    if (small.cueStage) small.cueStage.pose(pose || 'wave', 2600);
    clearTimeout(quiet);
    quiet = setTimeout(hush, 4600);
  }
  const lines = new IntersectionObserver((rows) => rows.forEach((r) => { if (r.isIntersecting && box.classList.contains('is-here') && !box.classList.contains('is-saying')) { lines.unobserve(r.target); say(r.target.dataset.say, r.target.dataset.sayPose); } }), { rootMargin: '-45% 0px -45% 0px' });
  $$('[data-say]').forEach((el) => lines.observe(el));
}
guide();
