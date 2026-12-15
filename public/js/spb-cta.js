/**
 * Service Package Builder promotion, loaded on every marketing page.
 *
 * - Pop-up card that invites visitors to build their own package (or finish a saved one)
 * - Floating "Build your package" button
 * - Pre-footer band with copy that fits the page the visitor is on
 * - Footer button
 *
 * Styles live in /css/spb-promo.css, which this script loads itself so pages
 * that use a different stylesheet (blog, SEO landing pages) still get them.
 */
(function initSpbPromo() {
  'use strict';

  var VERSION = '20261214sg';
  var path = (window.location.pathname || '/').replace(/\.html$/, '').replace(/\/index$/, '/') || '/';
  var onPricing = path === '/pricing';
  var onCheckout = path === '/checkout';
  var excluded = /^\/(admin|backend|user-portal|contract|resume-embed|resume-lightbox|service-builder-iframe|embed-code-generator)/.test(path);
  if (excluded) return;

  var DRAFT_KEY = 'cf-spb-draft-v1';
  var POP_KEY = 'cfSpbPopState';
  var POP_SESSION_KEY = 'cfSpbPopShown';
  var FAB_DISMISS_KEY = 'cfSpbCtaDismissed';
  var DAY = 24 * 60 * 60 * 1000;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function store(kind) {
    try { return kind === 'local' ? window.localStorage : window.sessionStorage; } catch (_) { return null; }
  }
  function readJson(kind, key) {
    var s = store(kind);
    if (!s) return null;
    try { return JSON.parse(s.getItem(key) || 'null'); } catch (_) { return null; }
  }
  function writeJson(kind, key, value) {
    var s = store(kind);
    if (!s) return;
    try { s.setItem(key, JSON.stringify(value)); } catch (_) { /* full or blocked */ }
  }
  function emit(name, detail) {
    try { window.dispatchEvent(new CustomEvent('cf:spb', { detail: Object.assign({ action: name, path: path }, detail || {}) })); } catch (_) { /* old browser */ }
  }
  // Some pages scroll the <body> instead of the window, so read whichever one is moving
  function scrollState() {
    var b = document.body;
    var el = document.scrollingElement || document.documentElement;
    if (b && b.scrollHeight > b.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(b).overflowY)) el = b;
    var top = Math.max(window.scrollY || 0, el.scrollTop || 0);
    var max = Math.max(1, el.scrollHeight - el.clientHeight);
    return { top: top, ratio: top / max };
  }
  function onAnyScroll(fn) {
    document.addEventListener('scroll', fn, { passive: true, capture: true });
    return function () { document.removeEventListener('scroll', fn, { passive: true, capture: true }); };
  }

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Saved package (from the builder's draft) ---------- */
  function getDraft() {
    var draft = readJson('local', DRAFT_KEY);
    if (!draft || !Array.isArray(draft.services) || !draft.services.length) return null;
    if (Date.now() - (draft.savedAt || 0) > 7 * DAY) return null;
    var total = draft.services.reduce(function (sum, s) {
      return sum + (Number(s.price) || 0) * (Number(s.quantity) || 1);
    }, 0);
    return { count: draft.services.length, total: total };
  }

  /* ---------- Page context ---------- */
  var CONTEXTS = [
    {
      test: /^\/podcast-production-atlanta/,
      kicker: 'Podcast pricing',
      title: 'Price your podcast session in about 2 minutes',
      body: 'Book 1 to 3 hour sessions with a 2-camera setup and full edit, or shoot-only by the hour. See your total live and get a Stripe invoice.',
      href: '/pricing?q=podcast#serviceBuilder',
      cta: 'Build my podcast package'
    },
    {
      test: /^\/event-videography-atlanta/,
      kicker: 'Event coverage pricing',
      title: 'Price your event coverage now',
      body: 'Choose 2 to 8 hours of filming with a recap video, add photography or a print booth, and get your invoice without a sales call.',
      href: '/pricing?q=event#serviceBuilder',
      cta: 'Build my event package'
    },
    {
      test: /^\/event-photo-printing-atlanta/,
      kicker: 'Print booth pricing',
      title: 'Build your on-site print booth package',
      body: 'Pick 4×6 or 5×7 prints, 1 to 3 hours on site, and add-ons like branded sleeves or a premium backdrop. Your total updates as you go.',
      href: '/pricing?category=printing#serviceBuilder',
      cta: 'Build my print package'
    },
    {
      test: /^\/videographer-(atlanta|douglasville)/,
      kicker: 'Video pricing',
      title: 'See exactly what your video costs',
      body: 'Events, podcasts, commercials and live multi-camera production, all with clear prices. Build your package and get a Stripe invoice in minutes.',
      href: '/pricing?category=videography#serviceBuilder',
      cta: 'Build my video package'
    },
    {
      test: /^\/systems/,
      kicker: 'Websites, priced up front',
      title: 'Start with the website. Build from there.',
      body: 'Starter, Business Pro and Brand Builder sites plus white-label systems for agencies, all priced up front in the package builder.',
      href: '/pricing?category=website#serviceBuilder',
      cta: 'Build my website package'
    }
  ];
  var DEFAULT_CONTEXT = {
    kicker: 'Service Package Builder',
    title: 'Build your package. Get your invoice in minutes.',
    body: 'Pick video, photo, web or print services, watch your total update live, and we’ll email you a secure Stripe invoice. No account and no sales call.',
    href: '/pricing#serviceBuilder',
    cta: 'Build your package'
  };
  var context = DEFAULT_CONTEXT;
  for (var i = 0; i < CONTEXTS.length; i += 1) {
    if (CONTEXTS[i].test.test(path)) { context = CONTEXTS[i]; break; }
  }

  var QUICK_PICKS = [
    { label: 'Event', icon: 'fa-champagne-glasses', href: '/pricing?q=event#serviceBuilder' },
    { label: 'Video', icon: 'fa-video', href: '/pricing?category=videography#serviceBuilder' },
    { label: 'Photo', icon: 'fa-camera', href: '/pricing?category=photography#serviceBuilder' },
    { label: 'Podcast', icon: 'fa-podcast', href: '/pricing?q=podcast#serviceBuilder' },
    { label: 'Website', icon: 'fa-globe', href: '/pricing?category=website#serviceBuilder' },
    { label: 'Print booth', icon: 'fa-print', href: '/pricing?category=printing#serviceBuilder' }
  ];

  /* ---------- Styles ---------- */
  function loadStyles(done) {
    if (document.getElementById('cfSpbPromoCss')) { done(); return; }
    var link = document.createElement('link');
    link.id = 'cfSpbPromoCss';
    link.rel = 'stylesheet';
    link.href = '/css/spb-promo.css?v=' + VERSION;
    var finished = false;
    var finish = function () { if (!finished) { finished = true; done(); } };
    link.onload = finish;
    link.onerror = finish;
    setTimeout(finish, 2500);
    document.head.appendChild(link);
  }

  /* ---------- Floating button ---------- */
  var fab = null;
  function injectFab() {
    if (onPricing) return; // the builder page has its own package bar
    var s = store('session');
    if (document.getElementById('cfSpbFab') || (s && s.getItem(FAB_DISMISS_KEY))) return;

    var draft = getDraft();
    var label = onCheckout ? 'Build another package' : draft ? 'Finish your package' : 'Build your package';

    fab = document.createElement('aside');
    fab.id = 'cfSpbFab';
    fab.className = 'cf-spb-fab';
    fab.setAttribute('aria-label', 'Service Package Builder shortcut');
    fab.innerHTML =
      '<a href="/pricing#serviceBuilder" class="cf-spb-fab-link">' +
        '<i class="fas fa-file-invoice-dollar" aria-hidden="true"></i>' +
        '<span>' + esc(label) + '</span>' +
        (draft ? '<b class="cf-spb-fab-badge" aria-label="' + draft.count + ' saved services">' + draft.count + '</b>' : '') +
      '</a>' +
      '<button type="button" class="cf-spb-fab-close" aria-label="Hide this shortcut"><i class="fas fa-xmark" aria-hidden="true"></i></button>';
    document.body.appendChild(fab);

    fab.querySelector('.cf-spb-fab-link').addEventListener('click', function () { emit('fab_click'); });
    fab.querySelector('.cf-spb-fab-close').addEventListener('click', function () {
      fab.classList.remove('is-visible');
      if (s) { try { s.setItem(FAB_DISMISS_KEY, '1'); } catch (_) { /* ignore */ } }
      setTimeout(function () { if (fab) { fab.remove(); fab = null; } }, 250);
    });

    // Show after the first screen, tuck away while reading down, return on scroll up,
    // and step aside when the closing band (which has its own button) is on screen
    var lastTop = 0;
    var bandInView = false;
    var band = document.getElementById('cfSpbBand');
    if (band && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        bandInView = entries[0].isIntersecting;
        toggle();
      }, { threshold: 0.15 }).observe(band);
    }
    var toggle = function () {
      if (!fab) return;
      var popOpen = document.documentElement.classList.contains('cf-spb-pop-open');
      var top = scrollState().top;
      var goingDown = top > lastTop + 4;
      var goingUp = top < lastTop - 4;
      if (goingDown || goingUp) lastTop = top;
      var show = top > 320 && !popOpen && !bandInView && (goingUp || (!goingDown && fab.classList.contains('is-visible')));
      fab.classList.toggle('is-visible', show);
    };
    toggle();
    onAnyScroll(toggle);
    fab.refresh = toggle;
  }

  /* ---------- Pop-up ---------- */
  function popAllowed() {
    if (onPricing || onCheckout) return false;
    var sess = store('session');
    if (sess && sess.getItem(POP_SESSION_KEY)) return false;
    var state = readJson('local', POP_KEY) || {};
    if (state.convertedAt && Date.now() - state.convertedAt < 14 * DAY) return false;
    if (state.dismissedAt && Date.now() - state.dismissedAt < 3 * DAY) return false;
    return true;
  }

  function buildPop(draft) {
    var pop = document.createElement('aside');
    pop.id = 'cfSpbPop';
    pop.className = 'cf-spb-pop';
    pop.setAttribute('role', 'dialog');
    pop.setAttribute('aria-modal', 'false');
    pop.setAttribute('aria-labelledby', 'cfSpbPopTitle');

    var picks = QUICK_PICKS.map(function (q) {
      return '<a class="cf-spb-pop-pick" href="' + q.href + '"><i class="fas ' + q.icon + '" aria-hidden="true"></i>' + esc(q.label) + '</a>';
    }).join('');

    var main = draft
      ? '<p class="cf-spb-pop-kicker"><span class="cf-spb-dot" aria-hidden="true"></span> Saved on this device</p>' +
        '<h2 id="cfSpbPopTitle">Your package is still here.</h2>' +
        '<div class="cf-spb-pop-draft">' +
          '<span>' + draft.count + ' service' + (draft.count === 1 ? '' : 's') + '</span>' +
          '<strong>$' + draft.total.toLocaleString() + '</strong>' +
        '</div>' +
        '<p class="cf-spb-pop-body">Pick up where you left off. Review it, then get your Stripe invoice in about a minute.</p>' +
        '<a class="cf-spb-pop-cta" href="/pricing#serviceBuilder">Finish my invoice <i class="fas fa-arrow-right" aria-hidden="true"></i></a>'
      : '<p class="cf-spb-pop-kicker"><span class="cf-spb-dot" aria-hidden="true"></span> Live pricing &middot; No sales call</p>' +
        '<h2 id="cfSpbPopTitle">Build your own package.</h2>' +
        '<p class="cf-spb-pop-body">Pick your services, see the price as you go, and get a secure Stripe invoice in minutes.</p>' +
        '<p class="cf-spb-pop-label">What are you planning?</p>' +
        '<div class="cf-spb-pop-picks">' + picks + '</div>' +
        '<a class="cf-spb-pop-cta" href="' + context.href + '">' + esc(context.cta) + ' <i class="fas fa-arrow-right" aria-hidden="true"></i></a>';

    pop.innerHTML =
      '<div class="cf-spb-pop-glow" aria-hidden="true"></div>' +
      '<button type="button" class="cf-spb-pop-close" aria-label="Close"><i class="fas fa-xmark" aria-hidden="true"></i></button>' +
      '<div class="cf-spb-pop-inner">' + main +
        '<button type="button" class="cf-spb-pop-later">Not now</button>' +
      '</div>';
    return pop;
  }

  function showPop() {
    if (document.getElementById('cfSpbPop') || !popAllowed()) return;
    // Don't interrupt someone who has a menu or another dialog open
    if (document.body.classList.contains('nav-open') || document.querySelector('.modal-overlay.active, [aria-modal="true"]:not(#cfSpbPop)')) return;

    var draft = getDraft();
    var pop = buildPop(draft);
    document.body.appendChild(pop);
    var sess = store('session');
    if (sess) { try { sess.setItem(POP_SESSION_KEY, '1'); } catch (_) { /* ignore */ } }

    document.documentElement.classList.add('cf-spb-pop-open');
    if (fab && fab.refresh) fab.refresh();
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { pop.classList.add('is-visible'); });
    });
    emit('pop_view', { draft: Boolean(draft) });

    var close = function (reason) {
      document.removeEventListener('keydown', onKey);
      pop.classList.remove('is-visible');
      document.documentElement.classList.remove('cf-spb-pop-open');
      if (fab && fab.refresh) fab.refresh();
      if (reason === 'dismiss') {
        var st = readJson('local', POP_KEY) || {};
        st.dismissedAt = Date.now();
        writeJson('local', POP_KEY, st);
      }
      emit('pop_' + reason);
      setTimeout(function () { pop.remove(); }, reduceMotion ? 0 : 320);
    };
    var onKey = function (e) { if (e.key === 'Escape') close('dismiss'); };
    document.addEventListener('keydown', onKey);

    pop.querySelector('.cf-spb-pop-close').addEventListener('click', function () { close('dismiss'); });
    pop.querySelector('.cf-spb-pop-later').addEventListener('click', function () { close('dismiss'); });
    Array.prototype.forEach.call(pop.querySelectorAll('a'), function (a) {
      a.addEventListener('click', function () {
        var st = readJson('local', POP_KEY) || {};
        st.convertedAt = Date.now();
        writeJson('local', POP_KEY, st);
        emit('pop_click', { href: a.getAttribute('href') });
      });
    });
  }

  function armPop() {
    if (!popAllowed()) return;
    var fired = false;
    var draft = getDraft();
    var armedAt = Date.now();
    var fire = function () {
      if (fired) return;
      fired = true;
      cleanup();
      showPop();
    };
    var onScroll = function () {
      if (scrollState().ratio >= 0.45) fire();
    };
    var onLeave = function (e) {
      if (!e.relatedTarget && e.clientY <= 0 && Date.now() - armedAt > 5000) fire();
    };
    var timer = setTimeout(function () {
      if (document.visibilityState === 'visible') fire();
    }, draft ? 6000 : 20000);
    var stopScroll = function () {};
    var cleanup = function () {
      clearTimeout(timer);
      stopScroll();
      document.removeEventListener('mouseout', onLeave);
    };
    stopScroll = onAnyScroll(onScroll);
    if (window.matchMedia && window.matchMedia('(pointer: fine)').matches) {
      document.addEventListener('mouseout', onLeave);
    }
  }

  /* ---------- Pre-footer band ---------- */
  function injectBand() {
    if (onPricing || onCheckout || document.getElementById('cfSpbBand')) return;
    var footer = document.querySelector('footer.footer, footer.site-footer, body > footer');
    if (!footer || !footer.parentNode) return;

    // Skip when the page already ends with its own builder call to action
    var inlines = document.querySelectorAll('.spb-cta-inline');
    var lastInline = inlines[inlines.length - 1];
    if (lastInline) {
      var gap = footer.getBoundingClientRect().top - lastInline.getBoundingClientRect().bottom;
      if (gap >= 0 && gap < 700) return;
    }

    var band = document.createElement('section');
    band.id = 'cfSpbBand';
    band.className = 'cf-spb-band';
    band.setAttribute('aria-labelledby', 'cfSpbBandTitle');
    band.innerHTML =
      '<div class="cf-spb-band-inner">' +
        '<div class="cf-spb-band-copy">' +
          '<p class="cf-spb-band-kicker"><span class="cf-spb-dot" aria-hidden="true"></span> ' + esc(context.kicker) + '</p>' +
          '<h2 id="cfSpbBandTitle">' + esc(context.title) + '</h2>' +
          '<p>' + esc(context.body) + '</p>' +
        '</div>' +
        '<div class="cf-spb-band-side">' +
          '<ol class="cf-spb-band-steps" aria-label="How it works">' +
            '<li><span>01</span>Pick your services</li>' +
            '<li><span>02</span>See your live total</li>' +
            '<li><span>03</span>Get a Stripe invoice</li>' +
          '</ol>' +
          '<div class="cf-spb-band-actions">' +
            '<a href="' + context.href + '" class="cf-spb-band-cta">' + esc(context.cta) + ' <i class="fas fa-arrow-right" aria-hidden="true"></i></a>' +
            '<a href="/contact" class="cf-spb-band-link">Questions? Talk to us first</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    band.querySelector('.cf-spb-band-cta').addEventListener('click', function () { emit('band_click'); });
    footer.parentNode.insertBefore(band, footer);
  }

  /* ---------- Footer button ---------- */
  function injectFooterCta() {
    if (onPricing) return;
    var brandCol = document.querySelector('.footer-brand-col');
    if (!brandCol || brandCol.querySelector('.footer-spb-cta')) return;
    var cta = document.createElement('a');
    cta.href = '/pricing#serviceBuilder';
    cta.className = 'footer-spb-cta hero-cta';
    cta.innerHTML = '<i class="fas fa-file-invoice-dollar" aria-hidden="true"></i> Build Your Package';
    var socialRow = brandCol.querySelector('.footer-social-row');
    if (socialRow) brandCol.insertBefore(cta, socialRow);
    else brandCol.appendChild(cta);
  }

  function boot() {
    // Retire the older in-page band if a page still has it
    var oldBand = document.getElementById('cfSpbCtaBand');
    if (oldBand) oldBand.remove();
    loadStyles(function () {
      injectBand();
      injectFab();
      injectFooterCta();
      armPop();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
