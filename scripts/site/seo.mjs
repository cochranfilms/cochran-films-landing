/**
 * Reads every public page the way a search engine's checker does, and says what it would complain about.
 *   node scripts/site/seo.mjs            the whole site
 *   node scripts/site/seo.mjs branding   one page
 */
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const PUB = new URL('../../public/', import.meta.url).pathname;
const SITE = 'https://www.cochranfilms.com';
const text = (s) => s.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&rsquo;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ').replace(/[’‘]/g, "'").replace(/\s+/g, ' ').replace(/ ([.,!?;:)”])/g, '$1').trim();
const map = readFileSync(join(PUB, 'sitemap.xml'), 'utf8');
const pages = [...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => !u.endsWith('.xml') && (!process.argv[2] || u.endsWith(`/${process.argv[2]}`)));
const fileOf = (path) => { const p = decodeURI(path).replace(/^\/|\/$/g, ''); return [p ? `${p}.html` : 'index.html', `${p}/index.html`, p].map((f) => join(PUB, f)).find((f) => existsSync(f) && statSync(f).isFile()); };
let bad = 0;
/** A map with one tag out of place is thrown away whole, so this comes first. */
function broken(xml) { const open = []; for (const [tag, end, name, self] of xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>|<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, '').matchAll(/<(\/?)([\w:-]+)[^>]*?(\/?)>/g)) { if (self) continue; if (!end) open.push(name); else if (open.pop() !== name) return tag; } return open[0] || (/&(?!amp;|lt;|gt;|quot;|apos;|#)/.test(xml.replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '')) ? 'a loose &' : ''); }
for (const f of ['sitemap.xml', 'blog/feed.xml']) { const at = broken(readFileSync(join(PUB, f), 'utf8')); if (at) { console.log(`${f} does not read: ${at}`); bad += 1; } }
const seen = { title: new Map(), description: new Map() };
for (const url of pages) {
  const file = fileOf(new URL(url).pathname); const say = [];
  if (!file) { console.log(url, '\n  no page for this address'); bad += 1; continue; }
  const html = readFileSync(file, 'utf8'); const flat = html.replace(/<script[\s\S]*?<\/script>|<template[\s\S]*?<\/template>|<!--[\s\S]*?-->/g, '');
  const one = (re) => html.match(re)?.[1];
  const title = text(one(/<title>([\s\S]*?)<\/title>/) || ''); const about = text(one(/<meta\s+name="description"\s+content="([^"]*)"/) || '');
  if (title.length < 20 || title.length > 65) say.push(`title is ${title.length} letters: ${title}`);
  if (about.length < 70 || about.length > 165) say.push(`description is ${about.length} letters`);
  for (const [k, v] of [['title', title], ['description', about]]) { if (seen[k].has(v)) say.push(`same ${k} as ${seen[k].get(v)}`); seen[k].set(v, url); }
  const heads = [...flat.matchAll(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/g)].map((m) => [Number(m[1]), text(m[2])]);
  if (heads.filter(([n]) => n === 1).length !== 1) say.push(`${heads.filter(([n]) => n === 1).length} H1s`);
  if (heads[0]?.[0] !== 1) say.push(`first heading is an H${heads[0]?.[0]}: ${heads[0]?.[1]}`);
  heads.forEach(([n, t], i) => { if (i && n > heads[i - 1][0] + 1) say.push(`jumps from H${heads[i - 1][0]} to H${n}: ${t}`); if (!t) say.push(`an empty H${n}`); });
  const canon = one(/<link\s+rel="canonical"\s+href="([^"]+)"/); if (canon !== url) say.push(`canonical is ${canon}`);
  if (!/<html[^>]+lang="/.test(html)) say.push('no language');
  if (/<meta\s+name="robots"[^>]+noindex/.test(html)) say.push('is in the sitemap but asks not to be listed');
  for (const p of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) if (!html.includes(`property="${p}"`)) say.push(`no ${p}`);
  if (!/name="twitter:card"/.test(html)) say.push('no twitter:card');
  for (const [img] of flat.matchAll(/<img\b[^>]*>/g)) if (!/\balt(=|\s|>)/.test(img)) say.push(`picture with no alt: ${img.slice(0, 90)}`);
  if (html.length > 125000) say.push(`page is ${Math.round(html.length / 1000)} KB, Bing likes under 125`);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
  if (!blocks.length) say.push('no structured data');
  for (const [, raw] of blocks) {
    try {
      const data = JSON.parse(raw); const all = [data, ...(data['@graph'] || [])];
      const body = text(flat);
      for (const f of all.filter((x) => x['@type'] === 'FAQPage')) for (const q of f.mainEntity) { if (!body.includes(text(q.name))) say.push(`question is not on the page: ${q.name}`); if (!body.includes(text(q.acceptedAnswer.text).slice(0, 60))) say.push(`answer is not on the page: ${q.name}`); }
      for (const v of all.filter((x) => x['@type'] === 'VideoObject')) { for (const k of ['name', 'thumbnailUrl', 'uploadDate', 'description']) if (!v[k]) say.push(`film has no ${k}`); if (v.contentUrl?.startsWith(SITE) && !fileOf(new URL(v.contentUrl).pathname)) say.push(`film file is missing: ${v.contentUrl}`); }
    } catch (e) { say.push(`structured data does not read: ${e.message}`); }
  }
  for (const m of flat.matchAll(/<a\b[^>]*href="(\/[^"#?]*)/g)) if (!fileOf(m[1]) && !/^\/(api|admin)/.test(m[1])) { const v = JSON.parse(readFileSync(join(PUB, 'vercel.json'), 'utf8')); if (![...v.redirects, ...v.rewrites].some((r) => new RegExp(`^${r.source.replace(/:\w+\*?/g, '.*')}$`).test(m[1]))) say.push(`link goes nowhere: ${m[1]}`); }
  if (say.length) { bad += say.length; console.log(url); [...new Set(say)].forEach((s) => console.log('  ', s)); }
}
console.log(bad ? `${bad} things to fix on ${pages.length} pages` : `all ${pages.length} pages are clean`);
process.exitCode = bad ? 1 : 0;
