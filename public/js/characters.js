/**
 * The Characters page: the sample under the cloth, the little maker, and the order form. Prices come from
 * /data/services-catalog.json, the same list the server checks before it makes a Stripe invoice.
 */
const $ = (q, at = document) => at.querySelector(q);
const $$ = (q, at = document) => [...at.querySelectorAll(q)];
const money = (n) => `$${Number(n).toLocaleString('en-US')}`;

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

/* ——— Play with one ——— */
const lab = $('[data-try]');
let named = false;
if (lab) {
  const section = lab.closest('section');
  const field = lab.elements.name;
  const work = () => {
    const kind = $('[name="kind"]:checked', lab);
    const color = $('[name="color"]:checked', lab);
    const name = field.value.trim() || 'Your name';
    section.style.setProperty('--c', color.dataset.hex);
    $$('[data-name]', section).forEach((e) => { e.textContent = name; });
    $$('[data-try-pic]', section).forEach((i, n) => { const src = `/assets/characters/${kind.value}.webp`; if (i.getAttribute('src') !== src) { i.src = src; if (!n) i.alt = `A sample character: ${kind.dataset.alt}`; } });
  };
  lab.addEventListener('input', (e) => {

    if (e.target.name === 'name') named = !!field.value.trim();
    if (e.target.name === 'kind') { if (!named) field.value = e.target.dataset.name; const c = $(`[name="color"][value="${e.target.dataset.color}"]`, lab); if (c && !c.checked) { c.checked = true; c.dispatchEvent(new Event('input', { bubbles: true })); } }
    work();
  }, true);
  lab.addEventListener('submit', (e) => e.preventDefault());
  work();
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
  const picked = () => [[form.elements.pack.value, 1], ...Object.entries(counts).filter(([, n]) => n > 0)];
  const total = () => picked().reduce((n, [id, q]) => n + priceOf(id) * q, 0);

  function show() {
    lines.replaceChildren(...picked().map(([id, q]) => { const li = document.createElement('li'); const a = document.createElement('span'); const b = document.createElement('span'); a.textContent = `${nameOf(id)}${q > 1 ? ` × ${q}` : ''}`; b.textContent = money(priceOf(id) * q); li.append(a, b); return li; }));
    const sum = money(total());
    totalAt.textContent = sum;
    const slate = `Your\\ntotal|${sum}|1`;
    if (board) { board.dataset.cueSlate = slate; const s = board.cueStage; if (s && s.setSlate) s.setSlate(slate); }
    $$('[data-add]', form).forEach((row) => { const n = counts[row.dataset.add] || 0; $('output', row).textContent = String(n); $('[data-less]', row).disabled = n === 0; $('[data-more]', row).disabled = n >= 10; });
    number = '';
  }
  form.addEventListener('change', (e) => { if (e.target.name === 'pack') { show(); if (board && board.cueStage && board.cueStage.clap) board.cueStage.clap(); } });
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
    show();
  }).catch(() => { /* the prices already on the page stay, and the server checks them */ });
  const ask = new URLSearchParams(location.search).get('pack');
  if (ask) { const i = $(`[name="pack"][value="character-${CSS.escape(ask)}"]`, form); if (i) i.checked = true; }
  show();

  /* What they made up above comes along, if they want it to */
  $$('[data-keep]').forEach((a) => a.addEventListener('click', () => {
    if (!lab) return;
    const kind = $('[name="kind"]:checked', lab); const color = $('[name="color"]:checked', lab); const mood = $('[name="mood"]:checked', lab);
    const what = [...kind.nextElementSibling.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).join(' ').trim().toLowerCase();
    idea = `${lab.elements.name.value.trim() || kind.dataset.name}: ${what}, ${color.value}, ${mood.value}`;
    $('span', kept).textContent = `We’ll send your idea along: ${idea}.`;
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
  const who = form.elements.who; const mail = form.elements.email;
  [who, mail].forEach((i) => i.addEventListener('input', () => wrong(i, '')));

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
    const name = who.value.trim(); const email = mail.value.trim();
    wrong(who, name ? '' : 'Enter your name.');
    wrong(mail, !email ? 'Enter your email so we can send your invoice.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? '' : 'That email doesn’t look right. Check it and try again.');
    if (!name || mail.hasAttribute('aria-invalid')) { (name ? mail : who).focus(); document.dispatchEvent(new CustomEvent('cf:oops')); return; }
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
      invoiceNumber: number, subtotal: sum, total: sum, date: new Date().toLocaleDateString('en-US'),
      projectType: ['Character design', business, idea && `Idea: ${idea}`].filter(Boolean).join('. ').slice(0, 240), eventDate: '',
    };
    try {
      let { response, result } = await post(order);
      if (response.status === 409 && result.retryable) { await new Promise((go) => { setTimeout(go, 2500); }); ({ response, result } = await post(order)); }
      if (!response.ok) throw new Error(result.error || 'We couldn’t make your invoice. Please try again, or call (470) 420-2169.');
      const notes = [result.emailWarning, result.adminEmailWarning].filter(Boolean).join(' ');
      sessionStorage.setItem('cfCheckout', JSON.stringify({ invoiceUrl: result.invoiceUrl, emailWarning: notes || null, paymentDueDate: result.paymentDueDate, result: { billingMode: result.billingMode, subscriptionModel: result.subscriptionModel, nextBillingDate: result.nextBillingDate, commitmentTerm: result.commitmentTerm }, customer: order.customer, services: order.services, total: sum, subtotal: sum, invoiceNumber: order.invoiceNumber, ts: Date.now() }));
      location.href = '/checkout';
    } catch (err) {
      status.textContent = err.message || 'We couldn’t make your invoice. Please try again, or call (470) 420-2169.';
      document.dispatchEvent(new CustomEvent('cf:oops'));
      send.textContent = words; send.removeAttribute('aria-disabled'); busy = false;
    }
  });
}
