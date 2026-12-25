/**
 * Meet Flare: twenty four seconds with him, on the homepage. One clock in real seconds runs a list of moments for each
 * shot, and CSS carries them out (/css/cf-meet.css). Touching something holds the clock until three seconds after the
 * last touch; pause beats everything. He only changes places behind the closed iris. cf.js loads this when it is close.
 */
const STARTS = [0, 4, 9, 15, 20];
const END = 24;
/** Where each shot looks finished, for a jump while paused and for anyone who gets the still version. */
const POSTER = [3, 8.4, 14, 17.3, END];
const NAMES = ['Hello', 'The way', 'The price', 'The message', 'Your turn'];
const SEEN = 'cf-meet-v1';
const PLACES = [
  ['Video', '/services#video', 'photos/cody-filming', 'See video'],
  ['Photos', '/services#photos', 'photos/shawnta-dress', 'See photos'],
  ['Podcasts', '/podcast-production-atlanta', 'photos/podcast-hero', 'See podcasts'],
  ['Websites', '/services#websites', 'sites/creator-collective', 'See websites'],
  ['Print booth', '/event-photo-printing-atlanta', 'photos/event-community', 'See the booth'],
];
const SERVICES = [
  ['event-duo-2hr', 'Event Duo', 'photos/photographer'],
  ['podcast-1hr', 'Podcast episode', 'photos/podcast-hero'],
  ['quick-print-4x6', 'Print booth', 'photos/event-community'],
  ['business-pro-site', 'Business website', 'sites/bizzi-cloud'],
];
const NOTE = 'Can you film our party in March?';
const TYPES = 15.7;
const SENDS = 17.2;
const JACKETS = [['cream', 'Cream'], ['black', 'Black'], ['gold', 'Gold'], ['carpet', 'Red carpet']];

const clamp = (x) => Math.max(0, Math.min(1, x));
const soft = (k) => k * k * (3 - 2 * k);
const money = (n) => `$${n.toLocaleString('en-US')}`;
const pic = (f) => `/assets/${f}.webp`;
const glyph = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const PLAY = '<path class="on" d="M8 5.6v12.8L18.6 12z"/>';
const PAUSE = '<path class="on" d="M7 5.5h3.6v13H7zM13.4 5.5H17v13h-3.6z"/>';
const HORN = '<path class="on" d="M4 9.6h3.2L12 5.6v12.8l-4.8-4H4z"/>';
const words = (s) => s.split(' ').map((w, i) => `<b style="--i:${i}">${w}</b>`).join(' ');
const script = (title, line) => `<div class="mf__words"><p class="mf__title">${words(title)}</p>${line ? `<p class="mf__line">${line}</p>` : ''}</div>`;

const HTML = `
  <div class="mf__shot">${script('Meet Flare.', 'He runs the set on this website.')}</div>
  <div class="mf__shot">${script('He points the way.', 'Not sure where to go? Tap him in the corner.')}
    ${PLACES.map(([t, , f], i) => `<button type="button" class="mf__pill" data-way="${i}"><img src="${pic(f)}" alt="" width="60" height="60" decoding="async">${t}</button>`).join('')}
    <a class="mf__card" href="/services"><img alt="" decoding="async"><b></b><span></span></a></div>
  <div class="mf__shot">${script('He holds up your price.', 'Pick what you need. The total is right there.')}
    <div class="mf__stack" aria-hidden="true"></div><p class="mf__total" aria-live="off"><span>Total</span><b></b></p>
    <div class="mf__chips" role="group" aria-label="Add or remove a service">${SERVICES.map(([id, t]) => `<button type="button" aria-pressed="false" data-pick="${id}">${t}</button>`).join('')}</div></div>
  <div class="mf__shot">${script('He listens.', 'Your note goes to a real person, who writes back in 24 hours.')}
    <div class="mf__mail"><div class="mf__note" aria-hidden="true"><small>Your message</small><p></p></div><i class="mf__flap"></i><button type="button" class="mf__send" data-send aria-label="Send. Just for show, nothing is sent.">Send</button></div></div>
  <div class="mf__shot">${script('Your turn.')}
    <figure class="mf__print" aria-hidden="true"><span><img alt="" width="300" height="300"></span><img src="/assets/brand/logo-black.webp" alt=""></figure>
    <div class="mf__dress" role="group" aria-label="Dress Flare">${JACKETS.map(([k, n]) => `<button type="button" class="is-${k}" data-coat="${k}" aria-label="${n} jacket"><i></i></button>`).join('')}<button type="button" class="mf__shades" data-specs>Shades</button></div>
    <div class="mf__go"><a class="cx-btn" data-build href="/pricing#serviceBuilder">Build your package</a><a class="cx-btn cx-btn--line" href="/flare">See what else he does</a></div></div>
  <button type="button" class="mf__him" data-him aria-label="Tap Flare"></button>
  <i class="mf__flash" aria-hidden="true"></i>
  <div class="mf__iris" data-iris="1" data-iris-by-hand aria-hidden="true"></div>
  <div class="mf__bars" role="group" aria-label="Chapters">${NAMES.map((n, i) => `<button type="button" data-shot="${i}" aria-label="${i + 1}. ${n}"><i><b></b></i></button>`).join('')}</div>
  <div class="mf__ctl"><button type="button" data-pause></button><button type="button" data-sound aria-pressed="false" aria-label="Sound"></button><button type="button" data-again aria-label="Play it again">${glyph('<path d="M5.2 12a6.8 6.8 0 1 0 2.2-5"/><path class="on" d="M3.6 4.4l6 .9-4.3 4.5z"/>')}</button></div>
  <button type="button" class="mf__skip" data-skip>Skip to the end</button>`;

/* ——— Sound, made on the spot. Off until someone asks for it, and always quiet. ——— */
function sounds() {
  let ctx = null;
  let on = false;
  const env = (peak, at, long, to) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, at + long); g.connect(to || ctx.destination); return g; };
  const noise = (peak, wait, long, type, hz) => {
    const at = ctx.currentTime + wait;
    const b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * long), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i += 1) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    s.buffer = b;
    f.type = type;
    f.frequency.value = hz;
    s.connect(f).connect(env(peak, at, long));
    s.start(at);
  };
  const tone = (peak, wait, long, hz, type = 'sine') => { const at = ctx.currentTime + wait; const o = ctx.createOscillator(); o.type = type; o.frequency.value = hz; o.connect(env(peak, at, long)); o.start(at); o.stop(at + long); };
  const make = {
    shutter() { noise(0.1, 0, 0.03, 'bandpass', 3200); noise(0.07, 0.055, 0.05, 'bandpass', 1700); },
    clap() { noise(0.16, 0, 0.05, 'highpass', 1400); tone(0.12, 0, 0.09, 190, 'triangle'); },
    tick() { tone(0.022, 0, 0.03, 1900); },
    note() { [[262, 0.07], [392, 0.045], [659, 0.02]].forEach(([hz, g]) => tone(g, 0, 1.7, hz)); },
  };
  return {
    play(n) { if (on && ctx) make[n](); },
    set(v) { on = v; if (v) { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); } },
    on: () => on,
  };
}

export async function film({ box, iris, live, lite, dress, outfit }) {
  const $ = (s, el = box) => el.querySelector(s);
  const $$ = (s, el = box) => [...el.querySelectorAll(s)];
  const flare = $('.cx-cue');
  const img = $('img', flare);
  $('.mf__still').remove();
  box.insertAdjacentHTML('beforeend', HTML);
  const shots = $$('.mf__shot');
  const bars = $$('[data-shot]');
  const him = $('[data-him]');
  const blades = $('.mf__iris');
  const flash = $('.mf__flash');
  const noise = sounds();
  iris(blades);
  const prices = fetch('/data/services-catalog.json').then((r) => r.json()).catch(() => ({}));
  /** @type {Record<string, {price: number}>} */
  const catalog = await prices;

  let s = null; // Flare
  let plain = lite() || !window.WebGL2RenderingContext;
  let t = 0;
  let n = -1;
  let next = 0;
  let going = false; // has it been started
  let paused = false;
  let done = false;
  let inView = false;
  let touched = -1e9;
  let gape = 0;
  let reach = 1; // how much of the blades' own size it takes to clear the corners
  let jump = null;
  let last = 0;
  let raf = 0;
  let flashed = false;
  let sent = false;
  let picks = [];
  let mine = false; // the viewer picked these, not the film
  let sum = { now: 0, from: 0, to: 0, at: 0 };
  let waits = [];
  const later = (f, ms) => { waits.push(setTimeout(f, ms)); };
  const show = (q) => $$(q, shots[n]).forEach((el) => el.classList.add('is-in'));
  const pose = (name, hold) => { if (s) s.pose(name, hold); else img.src = pic(`flare/${{ pointR: 'point-right', pointL: 'point-left' }[name] || name}`); };
  const hop = (p) => { if (s) s.hop(p); };
  /** Holds his eyes on something for a while: x and y from -1 to 1, or on you with 0, 0. */
  const eyes = (x, y, secs) => { if (s) { s.at = [x, y]; s.glance = secs; } };

  /* ——— 1 and 5: he takes your picture. One flash in a shot, however often he is asked. ——— */
  function pop() {
    noise.play('shutter');
    if (flashed) return;
    flashed = true;
    flash.animate([{ opacity: 0 }, { opacity: 0.86, offset: 0.08 }, { opacity: 0 }], { duration: 620, easing: 'ease-out' });
  }
  const snap = () => { if (s && window.CFCue.able()) s.snap(); else pop(); };
  flare.addEventListener('cue:clap', (e) => { if (e.detail && e.detail.flash) pop(); else noise.play('clap'); });

  /* ——— 2: he points, and the page he points at opens ——— */
  const pills = $$('[data-way]');
  const card = $('.mf__card');
  let open = -1;
  function way(i, page) {
    pills.forEach((p, k) => p.classList.toggle('is-now', k === i));
    if (s) s.aim(pills[i]); else pose(i < 3 ? 'pointL' : 'pointR');
    if (open >= 0 && open !== i) shut();
    if (page && open !== i) later(() => { if (n === 1 && pills[i].classList.contains('is-now')) grow(i); }, 190);
  }
  function shut() { if (open >= 0) { pills[open].classList.remove('is-open'); card.classList.remove('is-in'); delete box.dataset.open; open = -1; } }
  function grow(i) {
    const [title, href, photo, go] = PLACES[i];
    const p = pills[i];
    open = i;
    card.href = href;
    card.dataset.at = box.dataset.open = String(i);
    $('img', card).src = pic(photo);
    $('b', card).textContent = title;
    $('span', card).textContent = go;
    card.classList.add('is-in');
    p.classList.add('is-open');
    const a = p.getBoundingClientRect();
    const b = card.getBoundingClientRect();
    if (!plain) card.animate([{ transform: `translate(${a.left + a.width / 2 - b.left - b.width / 2}px, ${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / b.width}, ${a.height / b.height})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 460, easing: 'cubic-bezier(0.2, 1.25, 0.35, 1)' });
  }

  /* ——— 3: what you pick, and what it comes to ——— */
  const stack = $('.mf__stack');
  const priceOf = (id) => (catalog[id] && catalog[id].price) || 0;
  const total = () => picks.reduce((a, id) => a + priceOf(id), 0);
  const board = (v) => { $('.mf__total b').textContent = money(v); if (s) s.setSlate(v ? `Total\\n${money(v)}|${picks.length}|1` : 'Your\\ntotal|0|1'); };
  function deal() {
    SERVICES.forEach(([id, name, photo]) => {
      const i = picks.indexOf(id);
      let el = $(`[data-bill="${id}"]`, stack);
      $(`[data-pick="${id}"]`).setAttribute('aria-pressed', String(i >= 0));
      if (i < 0) { if (el) { el.dataset.bill = ''; el.classList.remove('is-in'); setTimeout(() => el.remove(), 350); } return; }
      if (!el) {
        el = document.createElement('p');
        el.dataset.bill = id;
        el.innerHTML = `<img src="${pic(photo)}" alt=""><span>${name}</span><b>${priceOf(id) ? money(priceOf(id)) : ''}</b>`;
        stack.append(el);
        el.getBoundingClientRect(); // so it has somewhere to drop from
      }
      el.style.setProperty('--i', String(i));
      el.classList.add('is-in');
    });
    const link = $('[data-build]');
    link.textContent = mine && picks.length ? 'Finish your package' : 'Build your package';
    link.href = mine && picks.length ? `/pricing?preselect=${picks.join(',')}#serviceBuilder` : '/pricing#serviceBuilder';
  }
  function pick(id, by) {
    if (by) mine = true;
    const add = !picks.includes(id);
    if (!by && !add) return;
    picks = add ? [...picks, id] : picks.filter((x) => x !== id);
    if (s) { eyes(0.8, 0.1, 1.4); if (!add) s.pose('slate'); }
    deal();
    sum = { now: sum.now, from: sum.now, to: total(), at: performance.now() + (add ? 260 : 60) };
    $('.mf__total').setAttribute('aria-live', by ? 'polite' : 'off');
    if (plain) { sum.now = sum.to; board(sum.now); }
    else if (add) later(() => { if (n === 2 && s) s.clap(); }, 420);
  }
  function count(now) {
    if (sum.now === sum.to || now < sum.at) return;
    const k = clamp((now - sum.at) / 420);
    const v = k === 1 ? sum.to : Math.round((sum.from + (sum.to - sum.from) * soft(k)) / 10) * 10;
    if (v !== sum.now) { sum.now = v; board(v); noise.play('tick'); }
  }

  /* ——— 4: the note. A picture of a form: nothing is sent, nothing is kept. ——— */
  const note = $('.mf__note p');
  const type = (k) => { const c = Math.round(clamp(k) * NOTE.length); if (note.cxC !== c) { note.cxC = c; note.textContent = NOTE.slice(0, c); } };
  function send() {
    if (sent) return;
    sent = true;
    type(1);
    const b = $('[data-send]');
    b.classList.add('is-down');
    if (plain) { pose('cheer'); return; }
    noise.play('tick');
    later(() => pose('work'), 90);
    later(() => { $('.mf__mail').classList.add('is-gone'); noise.play('tick'); }, 820);
    later(() => { pose('cheer', 1500); hop(1); }, 1400);
  }

  /* ——— 5: dress him ——— */
  function wear() {
    const o = outfit();
    const src = pic(`premiere/${o.jacket}${o.shades ? '-shades' : ''}`);
    $('.mf__print span img').src = src;
    if (plain && n === 4) img.src = src;
    $$('[data-coat]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.coat === o.jacket)));
    $('[data-specs]').setAttribute('aria-pressed', String(o.shades));
  }
  document.addEventListener('cf:look', wear);

  /**
   * The film. Each shot: where he starts, then the moments, in film seconds. A moment marked live is part of the action
   * and is left out when a shot is only being set up to look at.
   */
  const LIVE = true;
  const FILM = [
    { in: () => { pose('stand'); flare.style.visibility = 'hidden'; },
      set: () => { flare.style.visibility = ''; pose('wave'); },
      acts: [
        // In from above the frame, faster all the way down
        [0.3, () => { flare.style.visibility = ''; flare.animate([{ transform: 'translate(-50%, -140%)' }, { transform: 'translate(-50%, 0)' }], { duration: 400, easing: 'cubic-bezier(0.55, 0.05, 0.95, 0.6)' }); }, LIVE],
        [0.69, () => { box.classList.add('is-landed'); if (s) s.squash = 0.34; }, LIVE],
        [0.98, () => { if (s) s.spinV = 8; }, LIVE], [1.11, () => { if (s) s.spinV = -13; }, LIVE], [1.24, () => { if (s) s.spinV = 11; }, LIVE],
        [1.22, () => show('.mf__title')],
        [1.42, () => { pose('wave'); hop(0.5); eyes(0, 0, 2.4); }, LIVE],
        [1.62, () => show('.mf__line')],
      ] },
    { in: () => { pose('stand'); shut(); pills.forEach((p) => p.classList.remove('is-now')); },
      set: () => way(4, true),
      acts: [
        [4.2, () => { pose('present'); hop(0.45); }, LIVE],
        [4.42, () => show('.mf__pill')],
        [4.75, () => show('.mf__title')],
        [5.2, () => way(0), LIVE], [5.62, () => way(1), LIVE], [6.04, () => way(2), LIVE], [6.3, () => show('.mf__line')], [6.46, () => way(3), LIVE], [6.9, () => way(4, true), LIVE],
      ] },
    { in: () => { if (!mine) picks = []; sum = { now: mine ? total() : 0, from: 0, to: mine ? total() : 0, at: 0 }; deal(); board(sum.now); pose('slate'); },
      set: () => { if (!mine) SERVICES.slice(0, 3).forEach(([id]) => { if (!picks.includes(id)) picks.push(id); }); deal(); sum = { now: total(), from: 0, to: total(), at: 0 }; board(sum.now); },
      acts: [
        [9.35, () => show('.mf__title, .mf__chips, .mf__total')],
        [9.9, () => { if (!mine) pick('event-duo-2hr'); }, LIVE],
        [10.3, () => show('.mf__line')],
        [11.3, () => { if (!mine) pick('podcast-1hr'); }, LIVE],
        [12.7, () => { if (!mine) pick('quick-print-4x6'); }, LIVE],
      ] },
    { in: () => { sent = false; type(0); $('.mf__mail').classList.remove('is-gone'); $('[data-send]').classList.remove('is-down'); pose('stand'); },
      set: () => { type(1); pose('listen'); },
      acts: [
        [15.25, () => { show('.mf__mail'); eyes(-0.9, 0, 1.2); }],
        [15.55, () => pose('listen'), LIVE],
        [15.6, () => show('.mf__title')],
        [16.1, () => show('.mf__line')],
        [SENDS, send, LIVE],
      ] },
    { in: () => { wear(); pose('stand'); eyes(0, 0, 3); },
      set: () => { pose('proud'); wear(); },
      acts: [
        [20.4, () => { eyes(0, 0, 4); snap(); }, LIVE],
        [21.35, () => show('.mf__print')],
        [21.75, () => show('.mf__title')],
        [22.05, () => { pose('proud'); show('.mf__dress'); }],
        [22.35, () => { show('.mf__go'); }],
        [22.6, () => noise.play('note'), LIVE],
      ] },
  ];

  /** Puts a shot on. The iris is shut when this runs, so it is also when he moves. */
  function cut(k, still) {
    waits.forEach(clearTimeout);
    waits = [];
    n = k;
    next = 0;
    flashed = false;
    t = STARTS[k];
    box.dataset.on = String(k);
    box.classList.remove('is-landed');
    flare.style.visibility = '';
    shots.forEach((el, i) => { el.classList.toggle('is-on', i === k); el.inert = i !== k; $$('.is-in', el).forEach((x) => x.classList.remove('is-in')); });
    him.setAttribute('aria-label', ['Tap Flare and he takes your picture', 'Tap Flare', 'Tap Flare and he claps', 'Tap Flare', 'Tap Flare'][k]);
    bars.forEach((b, i) => { if (i === k) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
    place();
    FILM[k].in();
    if (still) {
      FILM[k].acts.forEach(([at, f, act]) => { if (at <= POSTER[k] && !act) f(); });
      FILM[k].set();
      t = POSTER[k];
      next = FILM[k].acts.filter(([at]) => at <= t).length;
    }
    if (k === 4) { $('[data-skip]').hidden = true; seen(); } else $('[data-skip]').hidden = plain;
    paint();
  }
  const seen = () => { try { localStorage.setItem(SEEN, '1'); } catch { /* private window: it plays again next time */ } };
  /** The iris sits on him, and reaches past the corners wherever he is. */
  function place() {
    const b = box.getBoundingClientRect();
    const f = flare.getBoundingClientRect();
    const x = f.left - b.left + f.width / 2;
    const y = f.top - b.top + f.height * 0.46;
    const r = Math.hypot(Math.max(x, b.width - x), Math.max(y, b.height - y)) + 6;
    blades.style.transform = `translate(${x}px, ${y}px)`;
    reach = (2 * r) / blades.offsetWidth;
  }
  function paint() {
    bars.forEach((b, i) => { const a = STARTS[i]; const k = plain ? Number(i <= n) : i < n ? 1 : i > n ? 0 : clamp((t - a) / ((STARTS[i + 1] || END) - a)); if (b.cxK !== k) { b.cxK = k; $('b', b).style.transform = `scaleX(${k})`; } });
    const stopped = paused || !going || done;
    const p = $('[data-pause]');
    if (p.cxS !== stopped) { p.cxS = stopped; p.innerHTML = glyph(stopped ? PLAY : PAUSE); p.setAttribute('aria-label', stopped ? 'Play' : 'Pause'); }
    box.classList.toggle('is-paused', paused);
  }
  /** A paused film holds him still too, unless he is being played with. */
  function rest(now) {
    if (!s) return;
    const off = paused && now - touched > 3000;
    if (off && s.visible) { s.visible = false; box.cxOff = true; } else if (!off && box.cxOff) { box.cxOff = false; s.visible = true; window.CFCue.only(null); }
  }

  function tick(now) {
    raf = 0;
    const dt = Math.min(1.2, Math.max(0, (now - last) / 1000));
    last = now;
    const playing = now - touched < 3000;
    const e = STARTS[n + 1] || END;
    if (going && inView && !paused && !done && jump === null) {
      if (!playing) t = Math.min(e, t + dt);
      // Playing with a shot that was about to end keeps it on
      else if (n < 4 && t > e - 0.3) t = e - 0.3;
    }
    const list = FILM[n].acts;
    while (next < list.length && t >= list[next][0]) { list[next][1](); next += 1; }
    if (n === 3 && !sent) type((t - TYPES) / (SENDS - TYPES - 0.25));
    count(now);
    // The iris, always moving at its own speed towards open or shut
    const want = jump !== null || (n < 4 && t > e - 0.28) || !going ? 0 : 1;
    gape = want ? Math.min(1, gape + dt / 0.5) : Math.max(0, gape - dt / 0.26);
    const k = want ? 1 - (1 - gape) ** 3 : gape * gape;
    if (blades.cxK !== k) { blades.cxK = k; blades.style.visibility = k >= 0.995 ? 'hidden' : ''; if (k < 0.995) blades.cxIris.set(k * reach - 0.0143); }
    if (gape <= 0 && jump !== null) { const to = jump; jump = null; cut(to, paused && to < 4); if (to < 4) done = false; } else if (gape <= 0 && going && n < 4 && t >= e) cut(n + 1);
    if (n === 4 && t >= END && !done) { done = true; window.cxStar = null; }
    paint();
    rest(now);
    if (n === 1 && t > 7.9) seen();
    const busy = jump !== null || gape !== want || now - touched < 3200 || sum.now !== sum.to || (going && inView && !paused && !done);
    if (busy && !document.hidden) run();
  }
  const run = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function kick() { if (!raf) { last = performance.now(); run(); } }
  const play = () => { touched = performance.now(); kick(); };
  function start() { if (!going) { going = true; done = false; } window.cxStar = s; kick(); }
  function go(k) {
    if (plain) { cut(k, true); return; }
    going = true;
    touched = -1e9;
    done = false;
    jump = k;
    window.cxStar = s;
    kick();
  }

  /* ——— Everything that can be pressed ——— */
  box.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !box.contains(b)) return;
    const d = b.dataset;
    if (d.shot) go(Number(d.shot));
    else if (b.hasAttribute('data-skip')) { paused = false; go(4); bars[4].focus({ preventScroll: true }); }
    else if (b.hasAttribute('data-again')) { paused = false; go(0); }
    else if (b.hasAttribute('data-pause')) {
      if (done) { paused = false; go(0); } else if (!going) { asked = true; start(); } else { paused = !paused; touched = -1e9; paint(); kick(); }
    } else if (b.hasAttribute('data-sound')) { noise.set(!noise.on()); horn(); if (noise.on()) noise.play('tick'); }
    else if (d.way) { play(); way(Number(d.way), true); }
    else if (d.pick) { play(); pick(d.pick, true); }
    else if (b.hasAttribute('data-send')) { play(); if (n === 3 && !plain) { t = Math.max(t, SENDS); } else send(); if (!sent) send(); }
    else if (d.coat) { play(); dress({ jacket: d.coat }); if (s) { s.spin -= Math.PI * 2; pose('proud'); } }
    else if (b.hasAttribute('data-specs')) { play(); dress({ shades: !outfit().shades }); pose(outfit().shades ? 'proud' : 'thumbs', 1500); }
    else if (b.hasAttribute('data-him')) {
      play();
      if (n === 0) snap(); else if (n === 2 && s) s.clap(); else { pose(n === 1 ? 'cheer' : n === 3 ? 'thumbs' : 'wave', 1700); hop(0.9); }
    }
  });
  // Resting on something with a mouse counts as playing with it, for as long as the mouse is alive on it.
  box.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const b = e.target.closest('[data-way], [data-pick], [data-send], [data-him], .mf__card, .mf__dress, .mf__go');
    if (!b) return;
    play();
    if (b.dataset.way && !b.classList.contains('is-now')) way(Number(b.dataset.way), true);
  }, { passive: true });
  box.addEventListener('focusin', (e) => { const b = e.target.closest('.mf__shot button, .mf__shot a'); if (b && b.matches(':focus-visible')) { play(); if (b.dataset.way) way(Number(b.dataset.way), true); } });
  const horn = () => { const b = $('[data-sound]'); b.setAttribute('aria-pressed', String(noise.on())); b.innerHTML = glyph(HORN + (noise.on() ? '<path d="M15.2 9.2a4 4 0 0 1 0 5.6M17.8 6.8a7.4 7.4 0 0 1 0 10.4"/>' : '<path d="M15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8"/>')); };
  horn();

  /* ——— Getting going ——— */
  let was = false;
  let asked = false;
  try { was = localStorage.getItem(SEEN) === '1'; } catch { /* private window */ }
  if (!plain) {
    s = await live(flare);
    if (!s || !window.CFCue.able()) { s = null; plain = true; }
  }
  box.classList.add('is-ready');
  if (plain) {
    box.classList.add('mf--plain');
    blades.style.visibility = 'hidden';
    cut(0, true);
    wear();
    return;
  }
  s.warm();
  cut(was ? 4 : 0, was);
  blades.cxIris.set(-0.0143);
  if (was) { going = true; done = true; box.classList.add('is-done'); gape = 0; kick(); }
  new ResizeObserver(() => { place(); }).observe(box);
  // There is only ever one of him: the film waits until the big one at the top of the page is gone.
  const first = document.querySelector('.cx-hero .cx-cue');
  let topGone = !first;
  const ready = () => { if (inView && topGone && !going && !was) start(); };
  if (first) new IntersectionObserver((r) => { topGone = !r[r.length - 1].isIntersecting; ready(); }).observe(first);
  let half = false;
  new IntersectionObserver((rows) => {
    const r = rows[rows.length - 1];
    half = r.intersectionRatio >= 0.5;
    inView = r.intersectionRatio > (going ? 0.2 : 0.49);
    window.cxStar = inView && going && !done ? s : null;
    if (half) ready();
    if (inView) kick();
  }, { threshold: [0, 0.2, 0.5, 0.75] }).observe(box);
  document.addEventListener('visibilitychange', () => { last = performance.now(); if (!document.hidden) kick(); });
  box.cxFilm = { go, cut, at: () => t, state: () => ({ t, n, paused, done, going, inView, picks, mine, sent, gape }) };
}
