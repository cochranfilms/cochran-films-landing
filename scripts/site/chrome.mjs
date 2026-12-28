/**
 * Puts the shared header, footer and icons into every page of the site.
 *
 *   npm run chrome             stamp every page
 *   npm run chrome -- --check  say which pages are out of date, change nothing
 *
 * The HTML files are the site. This only rewrites what sits between these marks:
 *   <!-- cf:head -->    ...  <!-- /cf:head -->      styles and script, with a version so browsers fetch new copies (kind="blog" for the blog)
 *   <!-- cf:header -->  ...  <!-- /cf:header -->    skip link, header, phone menu
 *   <!-- cf:footer band="event" -->  ...  <!-- /cf:footer -->   booking band (leave band out for none) and footer
 * and turns <i data-i="camera"></i> into a Lucide icon.
 */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const PUB = process.env.SITE_PUBLIC || join(HERE, '../../public');
const ICON_DIR = join(HERE, 'node_modules/lucide-static/icons');

const cache = new Map();
function paths(name) {
  if (!cache.has(name)) {
    const svg = readFileSync(join(ICON_DIR, `${name}.svg`), 'utf8');
    cache.set(name, svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '').replace(/\s*\n\s*/g, '').replace(/ \/>/g, '/>'));
  }
  return cache.get(name);
}
export const icon = (name, cls = '') => `<svg class="cx-icon${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true">${paths(name)}</svg>`;
/* Brand marks, which Lucide no longer carries. */
const BRAND = {
  instagram: '<rect width="20" height="20" x="2" y="2" rx="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><path d="M17.5 6.5h.01"/>',
  youtube: '<path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17"/><path d="m10 15 5-3-5-3z"/>',
  github: '<path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4"/><path d="M9 18c-4.51 2-5-2-7-2"/>',
};
const brand = (n) => `<svg class="cx-icon" viewBox="0 0 24 24" aria-hidden="true">${BRAND[n]}</svg>`;

const hash = (file) => createHash('sha256').update(readFileSync(join(PUB, file))).digest('hex').slice(0, 8);

const NAV = [['Home', '/'], ['Services', '/services'], ['Portfolio', '/portfolio'], ['Systems', '/systems'], ['Branding', '/branding'], ['Pricing', '/pricing'], ['Blog', '/blog/'], ['Careers', '/careers'], ['Contact', '/contact']];
/** Under the big links in the phone menu. */
const SMALL = [['Resume', '/resume'], ['Meet Flare', '/flare']];

const cue = (pose, alt, w, h, extra = '') => `<div class="cx-cue" data-cue="${pose[0]}"${extra}><img src="/assets/flare/${pose[1]}.webp" alt="${alt}" width="${w}" height="${h}" loading="lazy" decoding="async"></div>`;

function header(path) {
  const here = (href) => {
    const at = href.replace(/(.)\/$/, '$1');
    return path === at ? ' aria-current="page"' : at !== '/' && path.startsWith(`${at}/`) ? ' aria-current="true"' : '';
  };
  return `<a class="cx-skip" href="#main">Skip to the page</a>
<header class="cx-head">
  <div class="cx-head__in">
    <a class="cx-head__logo" href="/"><img src="/assets/brand/logo-white.webp" alt="Cochran Films, home" width="520" height="224"></a>
    <nav class="cx-nav" aria-label="Main">
      ${NAV.map(([t, h]) => `<a href="${h}"${here(h)}>${t}</a>`).join('\n      ')}
    </nav>
    <a class="cx-head__home" href="/"${here('/')}>${icon('house')}<span class="cx-hide">Home</span></a>
    <a class="cx-btn cx-btn--sm cx-head__book" href="/pricing#serviceBuilder">Book now</a>
    <button class="cx-head__toggle" type="button" aria-expanded="false" aria-controls="cx-menu"><i></i><span class="cx-hide">Open the menu</span></button>
  </div>
</header>
<div class="cx-menu" id="cx-menu">
  <nav aria-label="Menu">
    <ul class="cx-menu__big">
      ${NAV.map(([t, h], i) => `<li style="--i:${i}"><a href="${h}"${here(h)}>${t}${icon('arrow-right')}</a></li>`).join('\n      ')}
    </ul>
    <ul class="cx-menu__small">${SMALL.map(([t, h]) => `<li><a href="${h}"${here(h)}>${t}</a></li>`).join('')}<li><a href="tel:+14704202169">(470) 420-2169</a></li></ul>
  </nav>
  <div class="cx-menu__end"><div><p>Know what you need?</p><a class="cx-btn cx-btn--sm cx-btn--ink" href="/pricing#serviceBuilder">Build a package</a></div>${cue(['pointL', 'point-left'], 'Flare, the Cochran Films character, pointing at the button', 820, 820, ' data-cue-shadow="0" data-cue-touch="off"')}</div>
</div>`;
}

const BANDS = {
  default: ['Pick it. Price it.<br>Book it.', 'Choose video, photos, prints or a website. Watch the total as you go, and get your invoice in minutes. No account and no sales call.', '/pricing#serviceBuilder', 'Build your package'],
  podcast: ['Price your podcast<br>in two minutes.', 'Book one to three hours with two cameras and a full edit, or just the shoot. See your total and get your invoice.', '/pricing?q=podcast#serviceBuilder', 'Build my podcast'],
  event: ['Got a date?<br>We’ll bring the cameras.', 'Pick two to eight hours of filming with a recap video. Add photos or a print booth. Your total updates as you go.', '/pricing?q=event#serviceBuilder', 'Build my event'],
  print: ['Prints in their hands<br>before they leave.', 'Pick 4×6 or 5×7 prints and one to three hours on site. Add branded sleeves or a backdrop. Your total updates as you go.', '/pricing?category=printing#serviceBuilder', 'Build my print booth'],
  video: ['See what your<br>video costs.', 'Events, podcasts, commercials and live shows, all with clear prices. Build your package and get your invoice in minutes.', '/pricing?category=videography#serviceBuilder', 'Build my video'],
  photo: ['Listing going live?<br>Let’s shoot it.', 'Photos, video and drone for homes and properties. Pick what you need and see your total before you book.', '/pricing?category=photography#serviceBuilder', 'Build my shoot'],
  website: ['Start with the website.<br>Build from there.', 'Three website packages, priced up front. Pick one and get your invoice in minutes.', '/pricing?category=website#serviceBuilder', 'Build my website'],
};

function band(name) {
  const b = BANDS[name];
  if (!b) throw new Error(`No band called "${name}"`);
  return `<section class="cx-band cx-gold" aria-labelledby="cx-band-title">
  <div class="cx-shell">
    <div class="cx-band__copy"><h2 id="cx-band-title">${b[0]}</h2><p>${b[1]}</p><div class="cx-band__go"><a class="cx-btn cx-btn--ink" href="${b[2]}">${b[3]} ${icon('arrow-right', 'cx-icon--go')}</a><a class="cx-btn cx-btn--quiet" href="/contact">Ask us first</a></div></div>
    ${cue(['slate', 'slate'], 'Flare, the Cochran Films character, holding up a clapperboard', 820, 820, ' data-cue-slate="Your\\nscene.|1|1"')}
  </div>
</section>
`;
}

const COLS = [
  ['Make something', [['Event video', '/event-videography-atlanta'], ['Podcasts', '/podcast-production-atlanta'], ['Print booth', '/event-photo-printing-atlanta'], ['Real estate', '/real-estate-media'], ['Atlanta videographer', '/videographer-atlanta'], ['Douglasville videographer', '/videographer-douglasville'], ['Build a package', '/pricing']]],
  ['Studio', [['Services', '/services'], ['Portfolio', '/portfolio'], ['Systems', '/systems'], ['Branding', '/branding'], ['60/40 partnership', '/systems#partnership'], ['Blog', '/blog/'], ['Careers', '/careers'], ['Cody’s resume', '/resume'], ['Meet Flare', '/flare']]],
  ['Our family', [['Creator Collective', 'https://www.creatorcollective.media/'], ['Course Creator Academy', 'https://coursecreatoracademy.org/'], ['cochranfilms.studio', 'https://cochranfilms.studio'], ['Google reviews', 'https://maps.app.goo.gl/hdZVSuKzztsKMKo28']]],
];

function footer(bandName) {
  return `${bandName ? band(bandName) : ''}<footer class="cx-foot">
  <div class="cx-shell">
    <div class="cx-foot__grid">
      <div class="cx-foot__brand">
        <div><a class="cx-foot__logo" href="/"><img src="/assets/brand/logo-white.webp" alt="Cochran Films, home" width="520" height="224" loading="lazy" decoding="async"></a>
        <p>Video, photos, websites and systems. Based in Douglasville, Georgia. Serving Atlanta.</p></div>
        <div class="cx-foot__talk"><a href="tel:+14704202169">${icon('phone')}(470) 420-2169</a><a href="mailto:info@cochranfilms.com">${icon('mail')}info@cochranfilms.com</a>
        <div class="cx-foot__social"><a href="https://www.instagram.com/cochran.films">${brand('instagram')}<span class="cx-hide">Instagram</span></a><a href="https://www.youtube.com/@cochranfilmsllc">${brand('youtube')}<span class="cx-hide">YouTube</span></a><a href="https://github.com/cochranfilms">${brand('github')}<span class="cx-hide">GitHub</span></a></div></div>
      </div>
      ${/** @type {[string, string[][]][]} */ (COLS).map(([t, links]) => `<div><h2>${t}</h2><ul>${links.map(([a, h]) => `<li><a href="${h}">${a}</a></li>`).join('')}</ul></div>`).join('\n      ')}
    </div>
    <div class="cx-foot__end"><p>© 2026 Cochran Films LLC. Douglasville, GA 30134.</p><ul><li><a href="/privacy-policy">Privacy</a></li><li><a href="/terms">Terms</a></li></ul></div>
  </div>
</footer>`;
}

/**
 * The opening film plays when someone arrives from outside or reloads, not on clicks between our own pages, and never on
 * the way back from paying. This runs before anything is painted so the page never flashes first. If the film has not
 * started after three seconds of looking at the page, the page just shows. Phones fetch the film as a video (/assets/open/)
 * in the outfit this visitor picked, and leave the 3D for later.
 */
/** Every Three.js file Flare needs before he can start, and nothing a scene loads later. Their names change when they do. */
const three = (file = 'cue.js', all = []) => {
  for (const [, f] of readFileSync(join(PUB, 'js', file), 'utf8').matchAll(/(?:from|import)"\.\/(three-[A-Z0-9]+\.js)"/g)) if (!all.includes(f)) { all.push(f); three(f, all); }
  return all;
};

function opening() {
  const film = `var c=matchMedia('(pointer:coarse) and (max-width:640px) and (orientation:portrait)').matches,q=c||matchMedia('(pointer:coarse) and (max-height:480px)').matches,o={};if(q&&!calm){try{o=JSON.parse(localStorage.getItem('cf-flare-v1')||'{}')||{}}catch(e){}window.cxFilm=!c||o.rest||(navigator.connection&&navigator.connection.saveData)?Promise.resolve(null):fetch('/assets/open/'+(/^(black|gold|carpet)$/.test(o.jacket)?o.jacket:'cream')+(o.shades?'-shades':'')+'.mp4?v=${hash('assets/open/cream.mp4')}').then(function(r){return r.ok?r.blob():null}).catch(function(){return null})}`;
  const js = `(function(d,h){try{var n=performance.getEntriesByType('navigation')[0],t=n?n.type:'navigate';if(window.top!==window||/^\\/checkout/.test(location.pathname)||t==='back_forward'||(t!=='reload'&&d.referrer.indexOf(location.origin+'/')===0))return;h.classList.add('cx-opening');window.cxOpenAt=performance.now();var calm=matchMedia('(prefers-reduced-motion:reduce)').matches;${film}['/js/open.js?v=${hash('js/open.js')}'].concat(calm||q?[]:[${three().map((f) => `'/js/${f}',`).join('')}'/js/cue.js?v=${hash('js/cue.js')}']).forEach(function(u){var l=d.createElement('link');l.rel='modulepreload';l.href=u;d.head.appendChild(l)});var go=function(){setTimeout(function(){if(!window.cxOpenOn)h.classList.remove('cx-opening')},3000)};if(d.hidden)d.addEventListener('visibilitychange',go,{once:true});else go()}catch(e){h.classList.remove('cx-opening')}})(document,document.documentElement)`;
  return `<script>${js}</script>`;
}

/** also: more stylesheets that only this page needs, as in <!-- cf:head also="cf-take" --> */
function head(kind, also = '') {
  const css = [`<link rel="preload" href="/assets/fonts/poppins-800.woff2" as="font" type="font/woff2" crossorigin>`, `<link rel="stylesheet" href="/css/cf-chrome.css?v=${hash('css/cf-chrome.css')}">`];
  const own = kind === 'blog' ? 'blog/assets/css/blog.css' : 'css/cf.css';
  css.push(`<link rel="stylesheet" href="/${own}?v=${hash(own)}">`);
  for (const name of also.split(' ').filter(Boolean)) css.push(`<link rel="stylesheet" href="/css/${name}.css?v=${hash(`css/${name}.css`)}">`);
  return `${css.join('\n  ')}\n  ${opening()}\n  <script type="module" src="/js/cf.js?v=${hash('js/cf.js')}"></script>`;
}

const between = (html, tag, make) => {
  const re = new RegExp(`(<!-- cf:${tag}((?: [^>]*?)?) -->)[\\s\\S]*?(<!-- /cf:${tag} -->)`);
  const m = html.match(re);
  return m ? html.replace(re, () => `${m[1]}\n${make(m[2])}\n${m[3]}`) : html;
};
const attr = (s, name) => (s.match(new RegExp(`${name}="([^"]*)"`)) || [])[1];

/** One page in, the finished page out. The blog publisher copies its header and footer from a stamped post. */
export function stamp(html, urlPath) {
  let out = html.replace(/<i data-i="([a-z0-9-]+)"(?: class="([^"]*)")?><\/i>/g, (_, n, c) => (BRAND[n] ? brand(n) : icon(n, c)));
  out = between(out, 'head', (a) => `  ${head(attr(a, 'kind'), attr(a, 'also'))}`);
  out = between(out, 'header', () => header(urlPath));
  return between(out, 'footer', (a) => footer(attr(a, 'band')));
}

const urlOf = (file) => `/${relative(PUB, file).replace(/\\/g, '/').replace(/index\.html$/, '').replace(/\.html$/, '')}`.replace(/(.)\/$/, '$1');
function* pages(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === 'api' || e.name.startsWith('.')) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* pages(p); else if (e.name.endsWith('.html')) yield p;
  }
}

export function run(check) {
  // Icons used by cf.js, and the version of the character file it loads
  const jsFile = join(PUB, 'js/cf.js');
  const js = readFileSync(jsFile, 'utf8');
  const names = new Set([...js.matchAll(/icon\('([a-z0-9-]+)'/g)].map((m) => m[1]));
  for (const m of js.matchAll(/^ {2}\['([a-z0-9-]+)', /gm)) names.add(m[1]);
  const set = `{ ${[...names].sort().map((n) => `'${n}': '${paths(n)}'`).join(', ')} }`;
  const next = js.replace(/\/\* cf:icons \*\/[\s\S]*?\/\* \/cf:icons \*\//, () => `/* cf:icons */${set}/* /cf:icons */`).replace(/\/\* cf:cue \*\/[\s\S]*?\/\* \/cf:cue \*\//, () => `/* cf:cue */'/js/cue.js?v=${hash('js/cue.js')}'/* /cf:cue */`).replace(/\/\* cf:scenes \*\/[\s\S]*?\/\* \/cf:scenes \*\//, () => `/* cf:scenes */'/js/scenes.js?v=${hash('js/scenes.js')}'/* /cf:scenes */`).replace(/\/\* cf:meet \*\/[\s\S]*?\/\* \/cf:meet \*\//, () => `/* cf:meet */['/js/meet.js?v=${hash('js/meet.js')}', '/css/cf-meet.css?v=${hash('css/cf-meet.css')}']/* /cf:meet */`).replace(/\/\* cf:ride \*\/[\s\S]*?\/\* \/cf:ride \*\//, () => `/* cf:ride */'/js/ride.js?v=${hash('js/ride.js')}'/* /cf:ride */`).replace(/\/\* cf:open \*\/[\s\S]*?\/\* \/cf:open \*\//, () => `/* cf:open */'/js/open.js?v=${hash('js/open.js')}'/* /cf:open */`);
  let n = 0;
  if (next !== js) { n += 1; if (!check) writeFileSync(jsFile, next); }
  // The Branding page's own script brings in Byte and The Operator, and the film
  const brandFile = join(PUB, 'js/branding.js');
  const brand = readFileSync(brandFile, 'utf8');
  const brandNext = brand.replace(/\/\* cf:companions \*\/[\s\S]*?\/\* \/cf:companions \*\//, () => `/* cf:companions */'/js/companions.js?v=${hash('js/companions.js')}'/* /cf:companions */`)
    .replace(/\/\* cf:film \*\/[\s\S]*?\/\* \/cf:film \*\//, () => `/* cf:film */'${hash('assets/video/branding-wide.mp4')}${hash('assets/video/branding-tall.mp4')}'/* /cf:film */`);
  if (brandNext !== brand) { n += 1; if (!check) writeFileSync(brandFile, brandNext); }
  for (const file of pages(PUB)) {
    const html = readFileSync(file, 'utf8');
    if (!/<!-- cf:|<i data-i=/.test(html)) continue;
    const done = stamp(html, urlOf(file)).replace(/\/(css\/cf-branding\.css|js\/branding\.js)\?v=\w+/g, (_, own) => `/${own}?v=${hash(own)}`);
    if (done !== html) { n += 1; if (check) console.log('out of date:', relative(PUB, file)); else writeFileSync(file, done); }
  }
  console.log(check ? `${n} out of date` : `${n} updated`);
  return n;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const check = process.argv.includes('--check'); if (run(check) && check) process.exitCode = 1; }
