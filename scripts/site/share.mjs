/**
 * Draws the picture people see when they send a link: one per page, with Flare, the page's own headline and our own
 * photos, into public/assets/share/. Then writes the tags that make phones and apps pick it up. This is Flare out in the
 * world, so he comes from the film renderer (cinema/poses/), not from the live 3D.
 *   node share.mjs              every page
 *   node share.mjs careers      only the pages whose name contains "careers"
 *   node share.mjs --tags       only the tags
 * New page: add a row to PAGES. New blog post: nothing to do, the title and the cover are read from the post.
 */
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const root = new URL('../../public/', import.meta.url);
const SITE = 'https://www.cochranfilms.com';
const P = '/assets/photos/';
const S = '/assets/sites/';
const C = '/blog/assets/img/covers/';

/* page: [eyebrow, headline lines (the last one is gold), a line under it, Flare's pose, prints behind, name of the picture] */
const PAGES = {
  'index.html': ['Atlanta video and media studio', ['Lights.', 'Camera.', 'Booked.'], 'Video, photos, websites and booking systems from one Atlanta studio.', 'slate', [`${P}inaugural-ball.webp`, `${P}podcast-hero.webp`, `${P}dj-popo.webp`]],
  'services.html': ['What we make', ['You dream it.', 'We shoot it.'], 'Video, photos, instant prints, websites and logos. See what each one costs.', 'present', [`${P}event-interview.webp`, `${P}ceven-30.webp`, `${P}house.webp`]],
  'portfolio.html': ['Our work', ['Press play.', 'Meet our friends.'], 'Films, photos, homes and live websites, all made by Cochran Films.', 'cheer', [`${P}podcast-hero.webp`, `${P}inaugural-ball.webp`, `${P}shawnta-blue.webp`]],
  'systems.html': ['Websites and systems', ['You sleep.', 'It works.'], 'We build websites that take bookings, run memberships and send invoices.', 'work', [`${S}creator-collective.webp`, `${S}kuts-by-lee.webp`, `${S}bizzi-cloud.webp`]],
  'pricing.html': ['Prices and package builder', ['Tap it. Total it.', 'Book it.'], 'Pick what you need and watch the total as you go. No sales call.', 'point-left', [`${P}invoice-desk.webp`, `${P}event-community.webp`, `${P}cody-filming.webp`]],
  'careers.html': ['How to become a videographer', ['You love cameras.', 'Get paid for it.'], 'Eight steps, a day rate calculator and real tools to try.', 'thumbs', [`${P}cody-filming.webp`, `${P}event-community.webp`, '/assets/careers/kit-studio.webp']],
  'contact.html': ['We write back within 24 hours', ['Say hi.', 'We’re listening.'], 'Tell us about your event, video, photos or website.', 'listen', [`${P}event-interview.webp`, `${P}cody-filming.webp`]],
  'flare.html': ['The Cochran Films character', ['Say hi', 'to Flare.'], 'See what he’s made of, ride through his backlot, and dress him for the premiere.', 'wave', ['/flare/cheer.webp', '/flare/sleep.webp']],
  'branding.html': ['Branding and mascot design', ['Give your brand a face.', 'Then give it a job.'], 'Logos, brands and characters that work with your business.', 'proud', ['/assets/characters/coffee.webp', '/assets/companions/byte-invoice-dark-still.webp', '/assets/characters/garden.webp']],
  'resume.html': ['Resume', ['Cody Cochran', 'films it and', 'builds it.'], 'Founder of Cochran Films and Creator Collective in Atlanta.', 'point-right', [`${P}cody-portrait.webp`]],
  'checkout.html': ['Your invoice is ready', ['One step left.'], 'Look over your invoice and pay on Stripe’s secure page.', 'thumbs', [`${P}invoice-desk.webp`, `${P}cody-filming.webp`]],
  'privacy-policy.html': ['Privacy policy', ['Your info', 'is yours.'], 'How we collect, use and protect your information.', 'sleep', []],
  'terms.html': ['The terms', ['The terms.', 'The short kind.'], 'For using our website and working with Cochran Films.', 'think', []],
  '404.html': ['Wrong set', ['Nothing’s', 'filming here.'], 'Head back to the home page, look at our work, or see prices.', 'shrug', [`${P}studio-camera.webp`]],
  'event-photo-printing-atlanta.html': ['Event photo printing in Atlanta', ['Say cheese.', 'Take it home.'], 'Guests pose, pick a favorite and take a real photo home.', 'cheer', [`${P}inaugural-ball.webp`, `${P}event-community.webp`]],
  'event-videography-atlanta.html': ['Event videography in Atlanta', ['You throw it.', 'We film it.'], 'We film your party, talk or conference and cut a recap people share.', 'slate', [`${P}event-community.webp`, `${P}event-interview.webp`, `${P}dj-popo.webp`]],
  'podcast-production-atlanta.html': ['Podcast production in Atlanta', ['You talk.', 'We roll.'], 'Two cameras, good light and a full edit.', 'listen', [`${P}podcast-hero.webp`, `${P}event-interview.webp`]],
  'real-estate-media.html': ['Real estate photo and video', ['Open the door.', 'Before they visit.'], 'Photos, video and floor plans in Atlanta, back within 24 hours.', 'present', [`${P}house.webp`, '/assets/real-estate/exterior-03.webp', '/assets/wall/kitchen.webp']],
  'videographer-atlanta.html': ['Videographer in Atlanta', ['Atlanta has stories.', 'We film them.'], 'Ads, events, live shows and podcasts.', 'stand', [`${P}dj-popo.webp`, `${P}podcast-hero.webp`, `${P}inaugural-ball.webp`]],
  'videographer-douglasville.html': ['Videographer in Douglasville, GA', ['We live here.', 'We film here.'], 'For local shops, brands and events, and all over Atlanta.', 'wave', [`${P}cody-filming.webp`, `${S}kuts-by-lee.webp`, `${P}ceven-30.webp`]],
  'work/dickens-inaugural-ball.html': ['Mayor Andre Dickens Inaugural Ball', ['One big night.', 'A photo for', 'everyone.'], 'Instant photo prints at the Mayor’s ball in Atlanta.', 'proud', [`${P}inaugural-ball.webp`]],
  'work/iheart-storytime.html': ['Storytime with Legendary Jerry', ['T-Pain’s house.', 'Our cameras.'], 'How we filmed the show for iHeart.', 'slate', [`${P}podcast-hero.webp`]],
  'work/rice-way-challenge.html': ['The RICE Way Challenge', ['About $75,000.', 'For Black-owned', 'shops.'], 'We filmed the push for Black-owned businesses in Atlanta.', 'cheer', ['/assets/films/black-business.webp', `${P}event-hero.webp`]],
  'blog/index.html': ['Creator business and video journal', ['Read this.', 'Book more.'], 'Practical writing on video, podcasts, events and running a creative business.', 'sit', [`${C}price-the-finished-job.jpg`, `${C}sound-is-the-rebook.jpg`, `${C}one-link-for-the-client.jpg`], 'journal'],
  'blog/author/cody-cochran.html': ['Who writes this', ['Cody Cochran', 'makes films', 'and tools.'], 'Founder of Cochran Films in Atlanta and Douglasville.', 'proud', [`${P}cody-portrait.webp`], 'journal-cody'],
  'blog/checklists/choose-a-videographer.html': ['Checklist', ['How to choose', 'a videographer', 'in Atlanta'], 'Portfolio, kit, delivery, and a conversation you can check.', 'think', [`${C}how-to-choose-a-videographer-atlanta.jpg`], 'checklist-videographer'],
  'blog/checklists/in-house-versus-agency.html': ['Checklist', ['In-house hire', 'versus a studio'], 'Salary, gear, ramp-up and volume, side by side.', 'shrug', [`${C}real-cost-in-house-versus-agency.jpg`], 'checklist-in-house'],
  'blog/topics/atlanta-production.html': ['Our blog', ['Atlanta'], 'For buyers hiring video, podcast and event coverage in Atlanta.', 'present', [`${C}why-atlanta-brands-choose-a-full-stack-studio.jpg`, `${C}douglasville-to-main-stage-lessons.jpg`], 'topic-atlanta'],
  'blog/topics/creator-business.html': ['Our blog', ['Creator', 'business'], 'Pricing, clients, slow seasons, and turning a camera into a company.', 'thumbs', [`${C}turn-a-camera-into-a-company.jpg`, `${C}price-the-finished-job.jpg`], 'topic-creator-business'],
  'blog/topics/event-coverage.html': ['Our blog', ['Events'], 'Stages, conferences, and the print a guest carries home.', 'cheer', [`${C}corporate-event-videography-field-guide.jpg`, `${C}on-site-event-printing-brand-ambassadors.jpg`], 'topic-events'],
  'blog/topics/podcasting.html': ['Our blog', ['Podcasts'], 'A set, a sound standard, and a delivery rhythm.', 'listen', [`${C}podcast-production-atlanta-executive-guide.jpg`], 'topic-podcasts'],
  'blog/topics/systems-and-automation.html': ['Our blog', ['Let it run', 'itself'], 'Delivery, booking, and the systems that keep the work moving.', 'work', [`${C}building-systems-that-scale.jpg`, `${C}cloud-delivery-client-footage.jpg`], 'topic-systems'],
  'blog/topics/video-production.html': ['Our blog', ['Making', 'video'], 'Story, light, sound, and the grade.', 'slate', [`${C}color-grading-explained.jpg`, `${C}sony-fx6-fx3-location-setup.jpg`], 'topic-video'],
  'blog/topics/web-and-seo.html': ['Our blog', ['Websites'], 'The page that keeps selling when the crew is on set.', 'point-left', [`${C}web-development-for-creative-brands.jpg`], 'topic-websites'],
};
/* Pages that show another page's picture */
const SAME = { 'service-builder-iframe.html': 'pricing', 'embed-code-generator.html': 'pricing', 'resume-embed.html': 'resume', 'resume-lightbox.html': 'resume' };
for (const f of readdirSync(new URL('blog/page/', root))) if (f.endsWith('.html')) SAME[`blog/page/${f}`] = 'journal';

const POSES = {
  slate: 'holding a film slate', present: 'with both hands out', cheer: 'cheering', work: 'typing', 'point-left': 'pointing at the words', 'point-right': 'pointing at the photo', thumbs: 'giving a thumbs up', listen: 'listening',
  wave: 'waving', sleep: 'with its mane closed', think: 'thinking', shrug: 'shrugging', stand: 'smiling', proud: 'standing proud', sit: 'sitting down', 'point-up': 'pointing up',
};
const ROTA = ['point-left', 'think', 'thumbs', 'present', 'wave', 'proud', 'stand', 'listen'];
const plain = (s) => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, '’').replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** A post's title, cut where it breathes: at a colon or a full stop if it has one, else into even lines. */
function lines(title) {
  const cut = title.match(/^(.{8,}?[:.?])\s+(.{4,})$/);
  if (cut) return { white: cut[1].replace(/:$/, ''), gold: cut[2] };
  const words = title.split(' ');
  let at = Math.max(1, Math.round(words.length * 0.55));
  while (at < words.length - 1 && /^(a|an|the|to|of|in|for|is|not|and|your|than)$/i.test(words[at - 1])) at -= 1;
  at = Math.max(1, at);
  return { white: words.slice(0, at).join(' '), gold: words.slice(at).join(' ') };
}

/** @type {any[]} */
const jobs = Object.entries(/** @type {Record<string, any[]>} */ (PAGES)).map(([file, [eyebrow, head, lead, pose, prints, name]]) => ({ file, eyebrow, white: head.slice(0, -1).join('<br>'), gold: head[head.length - 1], lead, pose, prints, name: name || file.replace(/\.html$/, '').replace('index', 'home').replace('work/', 'work-') }));
readdirSync(new URL('blog/posts/', root)).filter((f) => f.endsWith('.html')).sort().forEach((f, i) => {
  const slug = f.replace('.html', '');
  const html = readFileSync(new URL(`blog/posts/${f}`, root), 'utf8');
  const title = plain((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] || slug);
  const topic = plain((html.match(/property="article:section" content="([^"]+)"/) || [])[1] || 'Our blog');
  jobs.push({ file: `blog/posts/${f}`, eyebrow: topic, ...lines(title), lead: '', pose: ROTA[i % ROTA.length], prints: [`${C}${slug}.jpg`], name: `post-${slug}`, post: true });
});

const args = process.argv.slice(2);
const only = args.find((a) => !a.startsWith('--'));
const picked = jobs.filter((j) => !only || j.name.includes(only) || j.file.includes(only));

const LOGO = '/assets/brand/logo-white.webp';
/** Nine blades around an open middle: the same lens as the site. */
function blades() {
  const n = 9; const R = 50; const r = 46; let out = '';
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2 + 0.2; const b = a + (Math.PI * 2) / n;
    const at = (k, t) => `${(50 + Math.cos(t) * k).toFixed(2)} ${(50 + Math.sin(t) * k).toFixed(2)}`;
    out += `<path d="M${at(r, a)} L${at(r, b)} L${at(R, b + 0.62)} A${R} ${R} 0 0 0 ${at(R, a + 0.62)} Z" fill="${i % 2 ? '#1d1a14' : '#25211a'}" stroke="#FFB200" stroke-opacity=".5" stroke-width=".35"/>`;
  }
  return out;
}
const PLACE = {
  1: [{ x: 806, y: 44, w: 356, r: 4 }],
  2: [{ x: 888, y: 40, w: 280, r: 5 }, { x: 896, y: 374, w: 270, r: -5 }],
};
function page(j) {
  const shots = j.prints.slice(0, 2);
  const places = PLACE[shots.length] || [];
  const one = shots.length === 1;
  const prints = shots.map((src, i) => { const p = places[i]; const tall = /portrait|invoice-desk|shawnta/.test(src); const me = /\/(flare|characters|companions)\//.test(src); return `<figure style="left:${p.x + (tall && one ? 50 : 0)}px;top:${p.y}px;width:${tall && one ? 300 : p.w}px;transform:rotate(${p.r}deg)"><img src="${src}" style="aspect-ratio:${tall && one ? '3/4' : '3/2'};${me ? `object-fit:contain;background:${/companions/.test(src) ? '#20208f' : '#FFB200'}` : ''}${tall ? ';object-position:50% 20%' : ''}"></figure>`; }).join('');
  const lens = one ? { x: 780, y: 384, r: 176, f: 430 } : shots.length ? { x: 806, y: 318, r: 200, f: 490 } : { x: 890, y: 318, r: 232, f: 556 };
  return `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/cf-chrome.css"><style>
*{box-sizing:border-box;margin:0}html,body{width:1200px;height:630px;overflow:hidden;background:#0b0a08}
.card{position:relative;width:1200px;height:630px;overflow:hidden;color:#fff;font-family:Inter,sans-serif;background:radial-gradient(560px 480px at ${lens.x}px ${lens.y}px,rgba(255,178,0,.34),rgba(255,140,0,.1) 55%,transparent 78%),radial-gradient(700px 420px at 0 110%,rgba(255,178,0,.13),transparent 70%),#0b0a08}
.logo{position:absolute;left:60px;top:48px;height:62px;width:auto}
.words{position:absolute;left:60px;top:150px;width:${j.post ? 508 : 516}px;height:330px;display:flex;flex-direction:column;justify-content:center}
.eye{margin-bottom:16px;color:#FFB200;font-weight:700;font-size:23px;letter-spacing:-.01em}
h1{font-family:Poppins,sans-serif;font-weight:800;line-height:1.01;letter-spacing:-.05em;${j.post ? 'text-wrap:balance' : 'white-space:nowrap'}}h1 span,h1 em{display:block;width:max-content;max-width:${j.post ? '100%' : 'none'};font-style:normal}h1 em{color:#FFB200}
.lead{position:absolute;left:60px;bottom:52px;width:490px;color:rgba(255,255,255,.86);font-size:25px;line-height:1.36;letter-spacing:-.01em;text-wrap:balance}
figure{position:absolute;padding:11px;background:#fffdf8;border-radius:7px;box-shadow:0 26px 60px rgba(0,0,0,.6)}figure img{display:block;width:100%;object-fit:cover;border-radius:2px}
.lens{position:absolute;left:${lens.x - lens.r}px;top:${lens.y - lens.r}px;width:${lens.r * 2}px;height:${lens.r * 2}px;border-radius:50%;box-shadow:0 0 0 ${Math.round(lens.r * 0.055)}px #14120d,0 0 0 ${Math.round(lens.r * 0.055) + 2}px rgba(255,178,0,.55),0 30px 80px rgba(0,0,0,.65);overflow:hidden;background:radial-gradient(circle at 50% 42%,#ffd772,#FFB200 58%,#f39a00)}
.lens svg{position:absolute;inset:0;width:100%;height:100%}
.flare{position:absolute;left:${lens.x}px;top:${lens.y + (j.pose === 'sit' ? 0 : 6)}px;height:${lens.f}px;transform:translate(-50%,-50%);filter:drop-shadow(0 18px 24px rgba(0,0,0,.35))}
</style><div class="card">${prints}<div class="lens"><svg viewBox="0 0 100 100">${blades()}</svg></div><img class="flare" src="/flare/${j.pose}.webp">
<img class="logo" src="${LOGO}"><div class="words"><p class="eye">${esc(j.eyebrow)}</p><h1><span>${j.white}</span><em>${j.gold}</em></h1></div><p class="lead">${j.lead || 'Read it on the Cochran Films blog.'}</p></div>`;
}

if (!args.includes('--tags')) {
  const require = createRequire(import.meta.url);
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('playwright-core')); }
  const TYPE = { css: 'text/css', js: 'text/javascript', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', woff2: 'font/woff2' };
  let html = '';
  const server = createServer(async (req, res) => {
    try {
      const path = decodeURIComponent(req.url.split('?')[0]);
      if (path === '/') { res.setHeader('content-type', 'text/html'); res.end(html); return; }
      res.setHeader('content-type', TYPE[path.split('.').pop()] || 'application/octet-stream');
      res.end(await readFile(path.startsWith('/flare/') ? new URL(`cinema/poses/${path.slice(7)}`, import.meta.url) : new URL(`.${path}`, root)));
    } catch { res.statusCode = 404; res.end(); }
  }).listen(0);
  const browser = await chromium.launch().catch(() => chromium.launch({ channel: 'chrome' }));
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  mkdirSync(new URL('assets/share/', root), { recursive: true });
  for (const j of picked) {
    html = page(j);
    await tab.goto(`http://localhost:${/** @type {import('node:net').AddressInfo} */ (server.address()).port}/`, { waitUntil: 'load' });
    const bad = await tab.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([document.fonts.load('800 80px Poppins'), document.fonts.load('700 23px Inter')]);
      // The biggest size at which every line fits its box
      /** @type {(s: string) => any} */
      const one = (s) => document.querySelector(s);
      const h = one('h1'); const box = one('.words'); const eye = one('.eye');
      /** @type {any[]} */
      const spans = [...h.children];
      for (let s = 92; s > 34; s -= 1) { h.style.fontSize = `${s}px`; if (h.scrollWidth <= box.clientWidth && spans.every((x) => x.offsetWidth <= box.clientWidth + 1) && h.offsetHeight + eye.offsetHeight + 16 <= box.clientHeight) break; }
      return [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src);
    });
    if (bad.length) throw new Error(`${j.name}: missing ${bad.join(', ')}`);
    let q = 90; let shot;
    do { shot = await tab.screenshot({ type: 'jpeg', quality: q }); q -= 6; } while (shot.length > 290000 && q > 50);
    writeFileSync(new URL(`assets/share/${j.name}.jpg`, root), shot);
  }
  await browser.close();
  server.close();
  console.log(`${picked.length} pictures`);
}

/* ——— The tags ——— */
const named = Object.fromEntries(jobs.map((j) => [j.name, j]));
const targets = [...picked.map((j) => [j.file, j]), ...(only ? [] : Object.entries(SAME).map(([f, n]) => [f, named[n]]))];
let wrote = 0;
for (const [file, j] of targets) {
  const at = new URL(file, root);
  // No picture drawn yet: the page keeps the one it has.
  if (!existsSync(at) || !existsSync(new URL(`assets/share/${j.name}.jpg`, root))) continue;
  let s = readFileSync(at, 'utf8');
  const was = s;
  // Phones and apps keep a share picture by its address for weeks. A changed picture gets a new one, so nobody sees the old.
  const url = `${SITE}/assets/share/${j.name}.jpg?v=${createHash('sha256').update(readFileSync(new URL(`assets/share/${j.name}.jpg`, root))).digest('hex').slice(0, 8)}`;
  const words = plain(`${j.white.replace(/<br>/g, ' ')} ${j.gold}`);
  const alt = `${words}${/[.?!]$/.test(words) ? '' : '.'} Flare, the Cochran Films character, ${POSES[j.pose]}.`;
  const get = (re) => (s.match(re) || [])[1];
  const title = get(/property="og:title" content="([^"]*)"/) || esc(plain(get(/<title>([\s\S]*?)<\/title>/) || 'Cochran Films'));
  const about = get(/property="og:description" content="([^"]*)"/) || get(/name="description" content="([^"]*)"/) || esc(j.lead);
  const had = /property="og:title"/.test(s);
  s = s.replace(/[ \t]*<meta (?:property|name)="(?:og:image(?::\w+)?|twitter:image(?::\w+)?|twitter:card)"[^>]*>\r?\n?/g, '');
  const tags = [
    `<meta property="og:image" content="${url}">`, `<meta property="og:image:secure_url" content="${url}">`, '<meta property="og:image:type" content="image/jpeg">', '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">', `<meta property="og:image:alt" content="${esc(alt)}">`,
    '<meta name="twitter:card" content="summary_large_image">', `<meta name="twitter:image" content="${url}">`, `<meta name="twitter:image:alt" content="${esc(alt)}">`,
  ];
  if (!had) tags.unshift('<meta property="og:type" content="website">', '<meta property="og:site_name" content="Cochran Films">', `<meta property="og:title" content="${title}">`, `<meta property="og:description" content="${about}">`);
  const block = tags.map((t) => `  ${t}\n`).join('');
  s = /property="og:title"/.test(s) ? s.replace(/([ \t]*<meta property="og:title"[^>]*>\r?\n?)/, (m) => `${m.endsWith('\n') ? m : `${m}\n`}${block}`) : s.replace(/(<\/title>\r?\n?)/, (m) => `${m.endsWith('\n') ? m : `${m}\n`}${block}`);
  if (s !== was) { writeFileSync(at, s); wrote += 1; }
}
console.log(`${wrote} pages tagged`);
