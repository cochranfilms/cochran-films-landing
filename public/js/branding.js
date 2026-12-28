/**
 * The Branding page: the sample under the cloth, Byte and The Operator, the little maker, a character on the job, and the
 * order form. Prices come from /data/services-catalog.json, the same list the server checks before it makes a Stripe invoice.
 */
const $ = (q, at = document) => at.querySelector(q);
const $$ = (q, at = document) => [...at.querySelectorAll(q)];
const money = (n) => `$${Number(n).toLocaleString('en-US', { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2 })}`;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const saver = () => calm.matches || (navigator.connection && navigator.connection.saveData);
const wait = (ms) => new Promise((go) => { setTimeout(go, ms); });
/** Something to do once, when it is close to the screen. */
const near = (el, room, then) => { const eye = new IntersectionObserver((rows) => { if (rows.some((r) => r.isIntersecting)) { eye.disconnect(); then(); } }, { rootMargin: room }); eye.observe(el); };
/** What this browser remembers for the visitor. Private windows remember nothing, and that is fine. */
const keep = { read(k) { try { return localStorage.getItem(k); } catch { return null; } }, write(k, v) { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return true; } catch { return false; } } };

/* ——— The film at the top. It plays by itself without sound, over and over, and only while somebody can see it ——— */
const film = $('[data-brand-film]');
if (film) {
  const root = document.documentElement;
  const v = /** @type {HTMLVideoElement} */ ($('video', film));
  const stop = $('[data-film-stop]', film);
  const sound = $('[data-film-sound]', film);
  const glow = /** @type {HTMLCanvasElement} */ ($('.br-film__glow', film));
  const upright = matchMedia('(max-width: 700px) and (orientation: portrait)');
  let seen = false;     // is it on the screen
  let held = saver();   // did somebody pause it, or ask for less motion or less data
  let heard = false;    // has the sound been on yet
  let light = 0;
  const FIRST = 1.2;    // where branding-*-start.webp was taken, in seconds (see scripts/site/film/finish.mjs)
  const EDIT = /* cf:film */'8077aba02559777e'/* /cf:film */; // changes when the film does, so nobody is shown an old copy
  const cut = () => (upright.matches ? 'tall' : 'wide');
  // The two smaller files are only for devices with a chip that plays them. Without one the film would stutter, so everybody else gets the plain one.
  let kind = '';
  const chip = (async () => {
    for (const [end, codec] of [['.av1', 'av01.0.09M.08'], ['.hevc', 'hvc1.1.6.L123.B0']]) {
      const can = await navigator.mediaCapabilities?.decodingInfo({ type: 'file', video: { contentType: `video/mp4; codecs="${codec}"`, width: 1920, height: 1080, bitrate: 3e6, framerate: 60 } }).catch(() => null);
      if (can?.supported && can.smooth && can.powerEfficient) { kind = end; return; }
    }
  })();
  const load = () => {
    if (v.dataset.cut === cut()) return;
    // The first time, it picks up from the very frame in the picture, so there is no blink
    const at = v.currentTime || (saver() ? 0 : FIRST);
    v.dataset.cut = cut();
    v.src = `/assets/video/branding-${cut()}${kind}.mp4?v=${EDIT}`;
    v.preload = 'auto';
    v.load();
    if (at) v.addEventListener('loadedmetadata', () => { v.currentTime = at; }, { once: true });
  };
  const label = () => {
    const off = v.paused;
    stop.classList.toggle('is-on', off);
    $('.cx-hide', stop).textContent = off ? 'Play the film' : 'Pause the film';
    sound.classList.toggle('is-on', !v.muted);
    $('[data-film-sound-say]', sound).textContent = v.muted ? 'Turn on sound' : 'Turn off sound';
  };
  const go = async () => {
    if (v.dataset.cut !== cut()) { await chip; load(); }
    try { await v.play(); } catch (e) {
      if (/** @type {Error} */ (e).name === 'AbortError') return;
      // Some phones only let it start again without sound, and some not at all until it is tapped
      if (!v.muted) { v.muted = true; label(); await v.play().catch(() => film.classList.remove('is-soon')); } else film.classList.remove('is-soon');
    }
  };
  v.addEventListener('playing', () => { if (kind && !v.videoWidth) { plain(); return; } film.classList.add('is-rolling'); film.classList.remove('is-soon'); stop.hidden = false; sound.hidden = false; label(); shine(); });
  // If a device was wrong about its chip, it still gets to see the film. Some say nothing and play only the sound.
  const plain = () => { if (!kind) { film.classList.remove('is-soon'); return; } kind = ''; delete v.dataset.cut; if (seen && !held) go(); else load(); };
  v.addEventListener('error', plain);
  v.addEventListener('pause', label);
  v.addEventListener('volumechange', label);
  $('[data-film-play]', film).addEventListener('click', () => { held = false; go(); });
  stop.addEventListener('click', () => { held = !v.paused; if (held) v.pause(); else go(); });
  sound.addEventListener('click', () => {
    v.muted = !v.muted;
    if (v.muted) return;
    v.volume = 1;
    // The music tells the story too, so the first time it starts from the top
    if (!heard) { heard = true; v.currentTime = 0; }
    held = false;
    go();
  });
  /* The light it throws on the walls when the screen is wider than the film: twelve pixels, a few times a second. */
  const pen = glow.getContext('2d');
  function shine() {
    clearInterval(light);
    const wide = film.clientWidth - v.clientWidth > 40;
    film.classList.toggle('is-lit', wide);
    if (wide && pen) light = window.setInterval(() => { if (v.paused) { clearInterval(light); return; } pen.globalAlpha = 0.35; try { pen.drawImage(v, 0, 0, 12, 7); } catch { /* no picture yet */ } }, 90);
  }
  addEventListener('resize', () => { if (film.classList.contains('is-rolling')) { if (v.dataset.cut !== cut()) { load(); if (!v.paused || (seen && !held)) go(); } shine(); } });
  const look = () => { if (seen && !document.hidden && !held) go(); else if (!v.paused) v.pause(); };
  document.addEventListener('visibilitychange', look);
  if (!held) film.classList.add('is-soon');
  // The opening film comes first. This one starts loading in the middle of it, so it is ready when the lens opens.
  const opened = root.classList.contains('cx-opening') ? new Promise((done) => { document.addEventListener('cf:opened', done, { once: true }); setTimeout(done, 6500); }) : Promise.resolve();
  if (!held) wait(root.classList.contains('cx-opening') ? 2200 : 0).then(() => chip).then(load);
  opened.then(() => new IntersectionObserver((rows) => { seen = rows[rows.length - 1].isIntersecting; look(); }, { threshold: 0.25 }).observe(film.querySelector('.br-film__screen')));
}

/* ——— The cloth ——— */
const WHO = { coffee: ['Perk', 'for a coffee shop'], gym: ['Clank', 'for a gym'], garden: ['Sprout', 'for a garden shop'], paint: ['Dab', 'for a painter'], bakery: ['Swirl', 'for a bakery'], home: ['Shingle', 'for a real estate agent'] };
const hero = $('[data-scene="unveil"]');
if (hero) {
  const say = $('[data-unveil-say]', hero);
  const btn = $('[data-unveil]', hero);
  const pic = $('.ch-hero__pic', hero);
  const alts = Object.fromEntries($$('[data-try] [name="kind"]').map((i) => [i.value, i.dataset.alt]));
  const kinds = Object.keys(WHO);
  let at = -1;
  const show = (kind) => { const b = document.createElement('b'); b.textContent = WHO[kind][0]; say.replaceChildren(b, `A sample ${WHO[kind][1]}`); btn.textContent = 'Who’s next?'; };
  hero.addEventListener('unveil:out', (e) => show(e.detail.kind));
  hero.addEventListener('unveil:on', () => { say.textContent = 'Who’s under there?'; btn.textContent = 'Pull the cloth'; });
  btn.addEventListener('click', () => {
    if (hero.classList.contains('is-live')) { hero.dispatchEvent(new CustomEvent('unveil:ask')); return; }
    at = (at + 1) % kinds.length; pic.src = `/assets/characters/${kinds[at]}.webp`; pic.alt = `A sample character: ${alts[kinds[at]]}`; show(kinds[at]);
  });
}

/* ——— Byte and The Operator, live ——— */
const crew = $('[data-crew]');
if (crew) {
  const asks = $$('[data-ask]', crew);
  const answer = $('[data-answer]', crew);
  const stage = $('.br-crew__stage', crew);
  const track = $('.br-crew__track', crew);
  const LINES = {
    plan: ['One sentence in. Byte writes the bill. The Operator holds the day, makes the folders and starts the gallery.', 'byte-invoice', 'operator-notes'],
    owe: ['Byte looks at the real invoices and answers with names, amounts and dates.', 'byte-finance', 'operator-ready'],
    day: ['Late invoices, messages waiting for an answer and what’s coming up, in one short list.', 'byte-mail', 'operator-slate'],
    flow: ['They find the right steps and show you every one. It stays off until you turn it on.', 'byte-ready', 'operator-photos'],
  };
  /** What they do in each part of the story: they are glad to see you, listen, sort, show the plan, wait for the yes, and celebrate. */
  const MOODS = { hello: 'act', say: 'listening', split: 'working', plan: 'presenting', yes: 'waiting', made: 'done', turn: 'act' };
  /** When each part starts, as a share of the scroll. scripts/site/scenes/job.js moves things at the same times. */
  const PARTS = [['turn', 0.885], ['made', 0.731], ['yes', 0.632], ['plan', 0.467], ['split', 0.248], ['say', 0.086], ['hello', 0]];
  /** The two of them, once they are up and moving */
  const cast = [];
  let turn = 0;
  let beat = 'hello';
  let asked = false;
  const START = ['operator-notes', 'byte-invoice'];
  const act = (pose, mood) => cast.forEach((c) => { c.el.dataset.pose = pose[c.i]; c.show.change({ pose: pose[c.i], mood, theme: 'dark' }); });
  const say = async (key) => {
    const mine = turn += 1;
    asks.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ask === key)));
    const [words, byte, operator] = LINES[key];
    const pose = [operator, byte];
    if (cast.length) { act(pose, 'thinking'); await wait(700); if (mine !== turn) return; }
    crew.dataset.asked = key; // for a scene that starts later
    crew.dispatchEvent(new CustomEvent('job:ask', { detail: key }));
    $$('[data-screen]', crew).forEach((p) => { p.hidden = p.dataset.screen !== key; });
    answer.textContent = words;
    if (cast.length) { act(pose, 'presenting'); await wait(3200); if (mine === turn) act(pose, 'act'); }
  };
  asks.forEach((b) => b.addEventListener('click', () => { asked = true; say(b.dataset.ask); }));
  const pinned = () => document.documentElement.classList.contains('cx-3d') && !crew.classList.contains('is-flat');
  const tell = (p) => {
    const next = PARTS.find(([, from]) => p >= from)[0];
    if (next === beat) return;
    beat = next;
    stage.dataset.beat = beat;
    turn += 1;
    act(START, MOODS[beat]);
    // The first time, they show how it works
    if (beat === 'turn' && !asked) { const mine = turn; setTimeout(() => { if (mine === turn && !asked) { asked = true; say('owe'); } }, 900); }
  };
  crew.addEventListener('job:at', (e) => tell(e.detail));
  // Until the 3D is ready the words follow the page by themselves
  const read = () => {
    if (!pinned() || crew.classList.contains('is-live')) return;
    const r = track.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    tell(Math.min(1, Math.max(0, ((parseFloat(getComputedStyle(stage).top) || 0) - r.top) / Math.max(1, r.height - stage.offsetHeight))));
  };
  addEventListener('scroll', read, { passive: true });
  read();
  // Somebody using the keyboard gets to the questions before the scroll does
  $('.br-turn', crew).addEventListener('focusin', () => {
    if (!pinned() || beat === 'turn') return;
    const r = track.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top - parseFloat(getComputedStyle(stage).top) + (r.height - stage.offsetHeight) * 0.97, behavior: 'instant' });
  });
  if (!saver()) near(crew, '900px', async () => {
    try {
      const { perform, canPerform } = await import(/* cf:companions */'/js/companions.js?v=0144f706'/* /cf:companions */);
      if (!canPerform()) return;
      // Flare in the corner gives them the room while they are on screen (see share() in cf.js)
      new IntersectionObserver((rows) => { window.cxShare = rows[rows.length - 1].isIntersecting ? Infinity : 0; }).observe(stage);
      ['operator', 'byte'].forEach((who, i) => {
        const el = $(`[data-stand="${who}"] .br-live`, crew);
        const canvas = document.createElement('canvas');
        canvas.setAttribute('aria-hidden', 'true');
        el.append(canvas);
        const c = { i, el, show: null };
        c.show = perform(canvas, { pose: el.dataset.live, mood: MOODS[beat], theme: 'dark' }, () => { el.classList.add('is-on'); cast.push(c); }, () => { el.classList.remove('is-on'); canvas.remove(); const n = cast.indexOf(c); if (n >= 0) cast.splice(n, 1); });
      });
    } catch { /* the pictures stay */ }
  });
}

/* ——— Play with one. What they make is kept in this browser, their logo too, so it is still there next time. ——— */
const lab = $('[data-try]');
const MINE = 'cf-your-character';
const LOGO = 'cf-your-logo';
const PICKS = ['kind', 'color', 'hat', 'eyes', 'outfit', 'hand', 'trim', 'mood'];
let named = false;
/** Who they made, the way the scenes want to hear it */
let who = null;
const job = $('[data-scene="wired"]');
if (lab) {
  const section = lab.closest('section');
  const field = lab.elements.name;
  const on = (n) => $(`[name="${n}"]:checked`, lab);
  const pick = (n, v) => { const i = $$(`[name="${n}"]`, lab).find((x) => x.value === v); if (i && !i.checked) { i.checked = true; return i; } return null; };
  const work = () => {
    const kind = on('kind');
    const color = on('color');
    const name = field.value.trim() || 'Your name';
    [section, job].forEach((e) => e && e.style.setProperty('--c', color.dataset.hex));
    $$('[data-name]').forEach((e) => { e.textContent = name; });
    $$('[data-try-pic]').forEach((i, n) => { const src = `/assets/characters/${kind.value}.webp`; if (i.getAttribute('src') !== src) { i.src = src; if (!n) i.alt = `A sample character: ${kind.dataset.alt}`; } });
    who = { kind: kind.value, color: color.value, trim: on('trim').value, mood: on('mood').value, name, on: { hat: on('hat').value, eyes: on('eyes').value, outfit: on('outfit').value, hand: on('hand').value }, logo: lab.cfLogo || null };
    if (job) { job.cfLook = who; job.dispatchEvent(new CustomEvent('wired:look', { detail: who })); }
  };
  const save = () => keep.write(MINE, JSON.stringify({ ...Object.fromEntries(PICKS.map((n) => [n, on(n).value])), name: field.value.trim(), named }));

  /* Theirs, from last time */
  try {
    const old = JSON.parse(keep.read(MINE) || 'null');
    if (old) { PICKS.forEach((n) => pick(n, old[n])); if (typeof old.name === 'string') field.value = old.name.slice(0, 14); named = !!old.named; }
  } catch { /* they start fresh */ }

  lab.addEventListener('input', (e) => {
    if (e.target.type === 'file') return;
    if (e.target.name === 'name') named = !!field.value.trim();
    if (e.target.name === 'kind') { if (!named) field.value = e.target.dataset.name; const c = $(`[name="color"][value="${e.target.dataset.color}"]`, lab); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('input', { bubbles: true })); } }
    work();
    save();
  }, true);
  lab.addEventListener('submit', (e) => e.preventDefault());

  /* One step at a time */
  const tabs = $$('[role="tab"]', lab);
  const sets = $$('[data-set]', lab);
  const open = (tab, focus) => { tabs.forEach((t) => { const mine = t === tab; t.setAttribute('aria-selected', String(mine)); t.tabIndex = mine ? 0 : -1; }); sets.forEach((p) => p.classList.toggle('is-on', p.id === tab.getAttribute('aria-controls'))); if (focus) tab.focus(); };
  $('[data-tabs]', lab).hidden = false;
  lab.classList.add('is-stepped');
  sets.forEach((p) => { p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', tabs.find((t) => t.getAttribute('aria-controls') === p.id).id); });
  tabs.forEach((t, i) => { t.addEventListener('click', () => open(t)); t.addEventListener('keydown', (e) => { const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]; if (to !== undefined) { e.preventDefault(); open(tabs[(to + tabs.length) % tabs.length], true); } }); });
  open(tabs[0]);

  /* On a phone the character stays in sight while the choices slide under it. The hint has been read by then. */
  const spot = $('.ch-try__stage', section);
  const pin = Math.ceil(parseFloat(getComputedStyle(spot).top)) || 0;
  if (getComputedStyle(spot).position === 'sticky') new IntersectionObserver((rows) => { const r = rows[rows.length - 1]; spot.classList.toggle('is-stuck', r.intersectionRatio < 1 && r.boundingClientRect.top <= pin + 2); }, { rootMargin: `${-pin - 1}px 0px 0px 0px`, threshold: [0.9, 1] }).observe(spot);

  /* Surprise me */
  const dice = $('[data-dice]', lab);
  dice.hidden = false;
  dice.addEventListener('click', () => {
    let last = null;
    const any = (n) => { const all = $$(`[name="${n}"]`, lab).filter((x) => !x.checked); const i = all[Math.floor(Math.random() * all.length)]; i.checked = true; last = i; if (n === 'kind' && !named) field.value = i.dataset.name; i.dispatchEvent(new Event('input', { bubbles: true })); };
    ['kind', 'color', 'trim', 'outfit', 'hat', 'hand'].forEach(any);
    if (Math.random() < 0.6) any('eyes');
    return last;
  });

  /* Their own logo. It never leaves the browser: it is read, made small and kept here. */
  const drop = $('.ch-drop', lab);
  const file = $('#ch-logo', lab);
  const shown = $('[data-logo-on]', lab);
  const no = $('[data-logo-no]', lab);
  const small = $('canvas', shown);
  const tell = (words) => { no.textContent = words || ''; no.hidden = !words; };
  const picture = (src) => new Promise((go, fail) => { const i = new Image(); i.onload = () => go(i); i.onerror = () => fail(new Error('unreadable')); i.src = src; });
  /** Trims the empty edges off and puts it on a plate it can be read on, whatever color they are wearing. */
  const plate = (img) => {
    const w0 = img.naturalWidth || 512; const h0 = img.naturalHeight || 512; const k = Math.min(1, 640 / Math.max(w0, h0)) * (Math.max(w0, h0) < 320 ? 320 / Math.max(w0, h0) : 1);
    const w = Math.max(1, Math.round(w0 * k)); const h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h).data;
    const at = (x, y) => { const i = (y * w + x) * 4; return [d[i], d[i + 1], d[i + 2], d[i + 3]]; };
    const corners = [at(0, 0), at(w - 1, 0), at(0, h - 1), at(w - 1, h - 1)];
    const clear = corners.filter((p) => p[3] < 20).length >= 3;
    const base = clear ? null : corners.every((p) => Math.abs(p[0] - corners[0][0]) + Math.abs(p[1] - corners[0][1]) + Math.abs(p[2] - corners[0][2]) < 24) ? corners[0] : undefined;
    let x0 = w; let y0 = h; let x1 = -1; let y1 = -1; let light = 0; let n = 0;
    for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
      const i = (y * w + x) * 4;
      const ink = d[i + 3] > 24 && (!base || Math.abs(d[i] - base[0]) + Math.abs(d[i + 1] - base[1]) + Math.abs(d[i + 2] - base[2]) > 36);
      if (ink) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); light += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11; n += 1; }
    }
    if (!n) return null;
    if (base === undefined) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; } // a full picture, edge to edge
    const iw = x1 - x0 + 1; const ih = y1 - y0 + 1;
    const pad = base === undefined ? 0 : Math.round(Math.max(iw, ih) * 0.09);
    // Nothing thinner than a ribbon and nothing taller than a flag, so it fits wherever it goes
    let W = iw + pad * 2; let H = ih + pad * 2; H = Math.max(H, W / 3); W = Math.max(W, H * 0.7);
    const f = 512 / Math.max(W, H); const out = document.createElement('canvas'); out.width = Math.round(W * f); out.height = Math.round(H * f);
    const o = out.getContext('2d'); const r = Math.min(out.width, out.height) * 0.14;
    o.beginPath(); if (o.roundRect) o.roundRect(1, 1, out.width - 2, out.height - 2, r); else o.rect(1, 1, out.width - 2, out.height - 2); o.clip();
    o.fillStyle = base ? `rgb(${base.slice(0, 3).join(',')})` : light / n > 178 ? '#1b1815' : '#ffffff'; o.fillRect(0, 0, out.width, out.height);
    o.imageSmoothingQuality = 'high'; o.drawImage(c, x0, y0, iw, ih, ((W - iw) / 2) * f, ((H - ih) / 2) * f, iw * f, ih * f);
    return out;
  };
  const show = (canvas) => {
    lab.cfLogo = canvas ? { canvas, aspect: canvas.width / canvas.height } : null;
    drop.hidden = !!canvas; shown.hidden = !canvas;
    if (canvas) { const g = small.getContext('2d'); const k = Math.min(320 / canvas.width, 200 / canvas.height); g.clearRect(0, 0, 320, 200); g.drawImage(canvas, (320 - canvas.width * k) / 2, (200 - canvas.height * k) / 2, canvas.width * k, canvas.height * k); }
    work();
    lab.dispatchEvent(new CustomEvent('maker:logo'));
  };
  const take = async (f) => {
    tell('');
    if (!f) return;
    const kind = /^image\/(png|jpeg|webp|svg\+xml)$/.test(f.type) || /\.(png|jpe?g|webp|svg)$/i.test(f.name);
    if (!kind) { tell('That file isn’t a picture we can use. Try a PNG, JPG, SVG or WebP.'); return; }
    if (f.size > 10 * 1024 * 1024) { tell('That picture is over 10 MB. Try a smaller one.'); return; }
    const url = URL.createObjectURL(/\.svg$/i.test(f.name) && f.type !== 'image/svg+xml' ? new Blob([f], { type: 'image/svg+xml' }) : f);
    try {
      const canvas = plate(await picture(url));
      if (!canvas) { tell('We couldn’t see anything in that picture. Is it empty?'); return; }
      show(canvas);
      if (!keep.write(LOGO, canvas.toDataURL('image/png'))) tell('It’s on! This browser won’t let us remember it, so you’ll have to add it again next time.');
    } catch { tell('We couldn’t open that picture. Try saving it as a PNG first.'); } finally { URL.revokeObjectURL(url); file.value = ''; }
  };
  file.addEventListener('change', () => take(file.files[0]));
  ['dragenter', 'dragover'].forEach((n) => drop.addEventListener(n, (e) => { e.preventDefault(); drop.classList.add('is-over'); }));
  ['dragleave', 'drop'].forEach((n) => drop.addEventListener(n, () => drop.classList.remove('is-over')));
  drop.addEventListener('drop', (e) => { e.preventDefault(); take(e.dataTransfer.files[0]); });
  $('[data-logo-off]', lab).addEventListener('click', () => { keep.write(LOGO, null); show(null); file.focus(); });
  const kept = keep.read(LOGO);
  if (kept && kept.startsWith('data:image/png')) picture(kept).then((i) => { const c = document.createElement('canvas'); c.width = i.naturalWidth; c.height = i.naturalHeight; c.getContext('2d').drawImage(i, 0, 0); show(c); }).catch(() => keep.write(LOGO, null));
  work();
}

/* ——— On the job. The scene plays it out, and the words here keep up with it. ——— */
/** business: [what happened, where it came from, what they say, how they feel about it, [where it goes, what got done] …] */
const DAYS = {
  coffee: [
    ['Someone orders coffee for 40', 'site', 'Forty coffees for Friday at 8! I’ve got this.', 'cheer', ['calendar', 'Friday at 8 AM is on the calendar'], ['pay', 'A $180 bill is written. You send it.']],
    ['The oat milk is almost gone', 'stock', 'Two cartons left. That won’t last until Saturday.', 'shy', ['mail', 'A reorder email is written. You send it.'], ['site', 'Oat milk drinks can be hidden with one tap']],
    ['A 5-star review comes in', 'reviews', 'Maya says we’re the best part of her morning!', 'dance', ['mail', 'A thank-you note is ready for Maya'], ['site', 'Her review is ready for your home page']],
  ],
  gym: [
    ['Somebody books a first class', 'site', 'A new face on Tuesday at 6! Let’s get them ready.', 'cheer', ['calendar', 'Their spot is saved for Tuesday at 6 PM'], ['mail', 'A “what to bring” note is ready to go']],
    ['A card gets turned down', 'pay', 'Chris’s card didn’t work. It happens.', 'shy', ['mail', 'A kind note with a link to fix it is ready'], ['calendar', 'Chris still has a spot on Thursday']],
    ['A member hasn’t come in', 'calendar', 'I haven’t seen Jordan in two weeks. Let’s say hi.', 'present', ['mail', 'A “we miss you” note is ready for Jordan'], ['pay', 'A free class is ready to add']],
  ],
  garden: [
    ['A customer has a question', 'mail', 'Lavender in the shade? I’d tell them to try hostas.', 'present', ['mail', 'The answer is written. You check it.'], ['site', 'The hostas page is linked for them']],
    ['The ferns are selling fast', 'stock', 'Six ferns left, and it’s only Wednesday!', 'cheer', ['mail', 'An order to your grower is written'], ['site', '“Only a few left” is ready to turn on']],
    ['Somebody books a delivery', 'site', 'Twelve roses to Maple Street on Saturday. Easy.', 'cheer', ['calendar', 'Saturday’s delivery is on the calendar'], ['stock', '12 roses are set aside']],
  ],
  paint: [
    ['Somebody wants a price', 'site', 'Three bedrooms, two coats. Here’s a good starting price.', 'present', ['pay', 'An estimate is written. You check it.'], ['calendar', 'A visit is held for Thursday at 2 PM']],
    ['A bill goes late', 'pay', 'The Parkers are 6 days late. I’ll be nice about it.', 'shy', ['mail', 'A friendly reminder is ready to send'], ['calendar', 'A call is set for Friday, just in case']],
    ['A job gets finished', 'calendar', 'That porch looks great. Let’s get you paid!', 'cheer', ['pay', 'The last bill is written. You send it.'], ['reviews', 'A note asking for a review is ready']],
  ],
  bakery: [
    ['A cake order comes in', 'site', 'A two-layer lemon cake for Saturday. Yum!', 'cheer', ['calendar', 'Pickup is on the calendar, Saturday at 10'], ['pay', 'A $40 deposit link is ready'], ['stock', 'Lemons and eggs are counted']],
    ['The strawberries run out', 'stock', 'No more strawberries today. I’ll let people know.', 'shy', ['site', '“Sold out today” is ready to turn on'], ['mail', 'A swap is ready to offer 2 customers']],
    ['A birthday is coming up', 'calendar', 'Ellie turns 7 next month. Last year it was unicorns!', 'dance', ['mail', 'A birthday note to her mom is ready'], ['pay', 'A birthday discount is ready to add']],
  ],
  home: [
    ['Somebody asks about a house', 'site', 'They love the one on Maple. Let’s show them around.', 'cheer', ['calendar', 'A showing is held, Saturday at 11 AM'], ['mail', 'The photos and floor plan are ready to send']],
    ['An offer comes in', 'mail', 'There’s an offer on Maple Street! You’ll want to see this.', 'cheer', ['calendar', 'A call is held for 4 PM today'], ['mail', 'A one-page summary is ready for you']],
    ['A sale closes', 'calendar', 'They got the keys! What a day.', 'dance', ['mail', 'A “welcome home” note is ready'], ['reviews', 'A note asking for a review is ready']],
  ],
};
if (job) {
  const ICON = Object.fromEntries($$('[data-app-icon]', job).map((t) => [t.dataset.appIcon, t]));
  const events = $('[data-events]', job);
  const say = $('[data-say-it]', job);
  const list = $('[data-done]', job);
  const kinds = $('[data-job-kind]', job);
  const tick = $('template[data-tick]', job);
  const icon = (name) => (ICON[name] ? ICON[name].content.cloneNode(true) : document.createDocumentFragment());
  let now = 0;
  let run = 0;
  let touched = false;
  let seen = false;
  const live = () => job.classList.contains('is-live');
  const task = () => DAYS[kinds.value][now];
  const speak = (words) => { say.textContent = words; say.hidden = !words; if (words) { say.classList.remove('is-in'); void say.offsetWidth; say.classList.add('is-in'); } };
  /** Everything about to happen, not done yet */
  const reset = () => {
    speak('');
    list.replaceChildren(...task().slice(4).map(([, words]) => { const li = document.createElement('li'); li.className = 'is-wait'; const t = document.createElement('span'); t.textContent = words; li.append(tick.content.cloneNode(true), t); return li; }));
    [...events.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === now)));
  };
  const step = (n) => {
    if (n === 1) speak(task()[2]);
    if (n >= 2 && n < 9 && list.children[n - 2]) list.children[n - 2].classList.remove('is-wait');
    // Nobody has touched anything yet, so the week goes on by itself
    if (n === 9 && !touched) setTimeout(() => { if (!touched && seen) play((now + 1) % 3); }, 1500);
  };
  const play = async (i) => {
    now = i; const mine = run += 1; reset();
    const t = task();
    if (live()) { job.dispatchEvent(new CustomEvent('wired:go', { detail: { id: mine, from: t[1], move: t[3], to: t.slice(4).map(([app]) => app) } })); return; }
    // No 3D here: the same thing, told in words
    if (saver()) { step(1); t.slice(4).forEach((_, n) => step(n + 2)); return; }
    await wait(700); if (mine !== run) return; step(1);
    for (let n = 0; n < t.length - 4; n += 1) { await wait(1000); if (mine !== run) return; step(n + 2); }
    await wait(2600); if (mine === run) step(9);
  };
  job.addEventListener('wired:step', (e) => { if (e.detail.id === run) step(e.detail.n); });
  const lay = () => {
    events.replaceChildren(...DAYS[kinds.value].map(([words, from], i) => { const b = document.createElement('button'); b.type = 'button'; const t = document.createElement('span'); t.textContent = words; b.append(icon(from), t); b.addEventListener('click', () => { touched = true; play(i); }); return b; }));
    now = 0; reset();
  };
  /** The one they made, on the job in their own line of work */
  const match = () => { if (who && kinds.value !== who.kind) { kinds.value = who.kind; lay(); if (seen) play(0); } };
  kinds.addEventListener('change', () => {
    touched = true;
    const i = lab && $(`[name="kind"][value="${kinds.value}"]`, lab);
    if (i && !i.checked) { i.checked = true; i.dispatchEvent(new Event('input', { bubbles: true })); }
    lay(); play(0);
  });
  if (lab) lab.addEventListener('input', () => match());
  if (who) kinds.value = who.kind;
  lay();
  job.addEventListener('wired:tap', (e) => { const at = DAYS[kinds.value].findIndex((d) => d[1] === e.detail.name); if (at >= 0) { touched = true; play(at); } });
  job.addEventListener('scene:live', () => { if (seen) play(now); });
  job.addEventListener('scene:flat', () => { if (seen) play(now); });
  // It starts when they get there. Wait a moment for the scene, but not forever.
  const eye = new IntersectionObserver((rows) => {
    const is = rows[rows.length - 1].isIntersecting;
    if (is === seen) return;
    seen = is;
    if (seen && (live() || job.classList.contains('is-flat') || !document.documentElement.classList.contains('cx-3d'))) play(now);
    if (!seen) run += 1;
  }, { threshold: 0.35 });
  eye.observe($('.br-job__stage', job));
}

/* ——— The order ——— */
const form = $('[data-order]');
if (form) {
  const lines = $('[data-lines]', form);
  const totalAt = $('[data-total]', form);
  const status = $('[data-status]', form);
  const send = $('.ch-send', form);
  const board = $('.ch-desk .cx-cue', form);
  const kept = $('[data-kept]', form);
  const counts = {};
  let catalog = null;
  let idea = '';
  let busy = false;
  let number = '';

  const priceOf = (id) => (catalog && catalog[id] ? Number(catalog[id].price) : Number($(`[data-price="${id}"]`, form).textContent.replace(/[^\d.]/g, '')));
  const nameOf = (id) => (catalog && catalog[id] ? catalog[id].name : id);
  /** These come with a whole brand already */
  const WITH_BRAND = { 'character-lead': 'Lead', 'character-showrunner': 'Showrunner' };
  /** Only a character that is live somewhere can be plugged into something */
  const LIVE = ['character-costar', 'character-lead', 'character-showrunner'];
  /** From here on an order can be paid in two halves. The server checks the same number (stripe-package-shared.js). */
  const HALF_FROM = 3000;
  const picked = () => [
    ...(WITH_BRAND[form.elements.pack.value] || form.elements.brand.value === 'none' ? [] : [[form.elements.brand.value, 1]]),
    ...(form.elements.pack.value === 'none' ? [] : [[form.elements.pack.value, 1]]),
    ...Object.entries(counts).filter(([id, n]) => n > 0 && (id !== 'character-connect' || LIVE.includes(form.elements.pack.value))),
  ];
  const total = () => picked().reduce((n, [id, q]) => n + priceOf(id) * q, 0);
  const halves = () => total() >= HALF_FROM && form.elements.plan.value === 'half';
  /** Half now. An odd cent goes on the first one. */
  const first = () => Math.ceil(total() * 50) / 100;

  function show() {
    lines.replaceChildren(...picked().map(([id, q]) => { const li = document.createElement('li'); const a = document.createElement('span'); const b = document.createElement('span'); a.textContent = `${nameOf(id)}${q > 1 ? ` × ${q}` : ''}`; b.textContent = money(priceOf(id) * q); li.append(a, b); return li; }));
    if (!picked().length) { const li = document.createElement('li'); li.textContent = 'Pick a brand or a character to get started.'; lines.append(li); }
    const sum = money(total());
    totalAt.textContent = sum;
    const pack = form.elements.pack.value;
    $('.br-rows', form).classList.toggle('is-in', !!WITH_BRAND[pack]);
    $('[data-brand-in]', form).hidden = !WITH_BRAND[pack];
    if (WITH_BRAND[pack]) $('[data-brand-in-name]', form).textContent = WITH_BRAND[pack];
    $('[data-pay]', form).hidden = total() < HALF_FROM;
    $('[data-pay-full]', form).textContent = `One invoice for ${sum}.`;
    $('[data-pay-half]', form).textContent = `${money(first())} now. ${money(total() - first())} when it’s finished.`;
    const split = $('[data-half-sum]', form);
    split.hidden = !halves();
    split.textContent = `Your first invoice is ${money(first())}. The second one comes when everything is finished.`;
    const slate = `Your\\ntotal|${sum}|1`;
    if (board) { board.dataset.cueSlate = slate; const s = board.cueStage; if (s && s.setSlate) s.setSlate(slate); }
    $$('[data-add]', form).forEach((row) => { const n = counts[row.dataset.add] || 0; $('output', row).textContent = String(n); const off = row.dataset.add === 'character-connect' && !LIVE.includes(pack); row.classList.toggle('is-off', off); $('[data-less]', row).disabled = off || n === 0; $('[data-more]', row).disabled = off || n >= 10; });
    number = '';
  }
  form.addEventListener('change', (e) => { if (['pack', 'brand', 'plan'].includes(e.target.name)) { show(); if (board && board.cueStage && board.cueStage.clap) board.cueStage.clap(); } });
  form.addEventListener('click', (e) => {
    const b = e.target.closest('[data-less], [data-more]');
    if (!b) return;
    const id = b.closest('[data-add]').dataset.add;
    counts[id] = Math.max(0, Math.min(10, (counts[id] || 0) + (b.hasAttribute('data-more') ? 1 : -1)));
    show();
  });
  fetch('/data/services-catalog.json').then((r) => r.json()).then((all) => {
    catalog = all;
    $$('[data-price]', form).forEach((e) => { const s = all[e.dataset.price]; if (s) e.textContent = money(s.price); });
    $$('[data-from]').forEach((e) => { const s = all[e.dataset.from]; if (s) e.textContent = money(s.price); });
    show();
  }).catch(() => { /* the prices already on the page stay, and the server checks them */ });
  // A link can come with something picked: ?pack=lead, ?brand=ignite, or ?brand=transform&pack=none
  const asked = new URLSearchParams(location.search);
  const start = (n, v) => { const i = $$(`[name="${n}"]`, form).find((x) => x.value === v); if (i) i.checked = true; };
  if (asked.get('brand')) { start('brand', `${asked.get('brand')}-brand`); if (!asked.get('pack')) start('pack', 'none'); }
  if (asked.get('pack')) start('pack', asked.get('pack') === 'none' ? 'none' : `character-${asked.get('pack')}`);
  show();

  /* What they made up above comes along, if they want it to */
  const WEAR = { cap: 'a cap', hard: 'a hard hat', chef: 'a chef hat', beanie: 'a beanie', crown: 'a crown', round: 'glasses', shades: 'shades', bow: 'a bow tie', apron: 'an apron', belt: 'a tool belt', jacket: 'a jacket', cape: 'a cape', sign: 'a sign', bag: 'a bag', wrench: 'a wrench' };
  $$('[data-keep]').forEach((a) => a.addEventListener('click', () => {
    if (!lab || !who) return;
    const kind = $('[name="kind"]:checked', lab);
    const what = [...kind.nextElementSibling.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim().toLowerCase();
    const wears = Object.values(who.on).map((v) => WEAR[v]).filter(Boolean);
    idea = `${lab.elements.name.value.trim() || kind.dataset.name}: ${what}, ${who.color}, ${who.mood}${wears.length ? `, with ${wears.join(', ')}` : ''}`;
    $('span', kept).textContent = `We’ll send your idea along: ${idea}.${who.logo ? ' We’ll ask you for your logo.' : ''}`;
    kept.hidden = false;
  }));
  $('[data-unkeep]', form).addEventListener('click', () => { idea = ''; kept.hidden = true; });

  const wrong = (input, words) => {
    const at = input.closest('.cx-field');
    let p = $('.ch-field__no', at);
    if (!words) { input.removeAttribute('aria-invalid'); input.removeAttribute('aria-describedby'); if (p) p.remove(); return; }
    if (!p) { p = document.createElement('p'); p.className = 'ch-field__no'; p.id = `${input.id}-no`; at.append(p); }
    p.textContent = words; input.setAttribute('aria-invalid', 'true'); input.setAttribute('aria-describedby', p.id);
  };
  const person = form.elements.who; const mail = form.elements.email;
  [person, mail].forEach((i) => i.addEventListener('input', () => wrong(i, '')));

  /* The check that a person is ordering loads when they get to the form */
  let guard = false;
  const arm = () => { if (guard || !window.CFTurnstile) return; guard = true; window.CFTurnstile.mount($('.ch-desk__form', form), { action: 'checkout', before: send }); };
  form.addEventListener('focusin', arm);
  const near = new IntersectionObserver((rows) => { if (rows.some((r) => r.isIntersecting)) { near.disconnect(); arm(); } }, { rootMargin: '300px' });
  near.observe($('.ch-desk', form));

  async function post(order) {
    const token = window.CFTurnstile ? await window.CFTurnstile.token($('.ch-desk__form', form)) : '';
    const response = await fetch('/api/stripe/create-invoice', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Idempotency-Key': order.invoiceNumber }, body: JSON.stringify({ ...order, turnstileToken: token }) });
    const raw = await response.text();
    let result = {};
    try { result = raw ? JSON.parse(raw) : {}; } catch { throw new Error('Something went wrong on our side. Please try again, or call (470) 420-2169.'); }
    return { response, result };
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (busy) return;
    if (!picked().length) { status.textContent = 'Pick a brand or a character first.'; form.scrollIntoView({ block: 'start', behavior: calm.matches ? 'auto' : 'smooth' }); return; }
    const name = person.value.trim(); const email = mail.value.trim();
    wrong(person, name ? '' : 'Enter your name.');
    wrong(mail, !email ? 'Enter your email so we can send your invoice.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'That email doesn’t look right. Check it and try again.');
    if (!name || mail.hasAttribute('aria-invalid')) { (name ? mail : person).focus(); document.dispatchEvent(new CustomEvent('cf:oops')); return; }
    busy = true; status.textContent = '';
    const words = send.textContent; send.textContent = 'Making your invoice…'; send.setAttribute('aria-disabled', 'true');
    document.dispatchEvent(new CustomEvent('cf:work'));
    // The same order sent twice is still one invoice
    number = number || `CF-${Date.now()}`;
    const sum = total();
    const business = form.elements.business.value.trim();
    const order = {
      customer: { name, email, phone: form.elements.phone.value.trim() },
      services: picked().map(([id, q]) => ({ id, name: nameOf(id), price: priceOf(id), duration: catalog && catalog[id] ? catalog[id].duration : '', quantity: q })),
      invoiceNumber: number, subtotal: sum, total: sum, plan: halves() ? 'half' : 'full', date: new Date().toLocaleDateString('en-US'),
      projectType: [picked().some(([id]) => id.startsWith('character-')) ? 'Branding and character' : 'Branding', business, idea && `Idea: ${idea}`].filter(Boolean).join('. ').slice(0, 240), eventDate: '',
    };
    try {
      let { response, result } = await post(order);
      if (response.status === 409 && result.retryable) { await new Promise((go) => { setTimeout(go, 2500); }); ({ response, result } = await post(order)); }
      if (!response.ok) throw new Error(result.error || 'We couldn’t make your invoice. Please try again, or call (470) 420-2169.');
      const notes = [result.emailWarning, result.adminEmailWarning].filter(Boolean).join(' ');
      sessionStorage.setItem('cfCheckout', JSON.stringify({ invoiceUrl: result.invoiceUrl, emailWarning: notes || null, paymentDueDate: result.paymentDueDate, result: { billingMode: result.billingMode, subscriptionModel: result.subscriptionModel, nextBillingDate: result.nextBillingDate, commitmentTerm: result.commitmentTerm }, customer: order.customer, services: order.services, total: result.total ?? sum, subtotal: sum, later: result.later || null, invoiceNumber: order.invoiceNumber, ts: Date.now() }));
      location.href = '/checkout';
    } catch (err) {
      status.textContent = err.message || 'We couldn’t make your invoice. Please try again, or call (470) 420-2169.';
      document.dispatchEvent(new CustomEvent('cf:oops'));
      send.textContent = words; send.removeAttribute('aria-disabled'); busy = false;
    }
  });
}
