/**
 * Tells search engines which pages changed (https://www.indexnow.org). Bing, Yandex, Naver, Seznam and Yep share what they hear.
 * Vercel runs it once a day. It reads our own sitemap and sends the pages whose date is from the last two days, so on a quiet
 * day it sends nothing. The key is not a secret: it is the name of a file on this site that proves the site is ours.
 */
const SITE = 'https://www.cochranfilms.com';
const KEY = '14bfe2efca261816a25cd2ece98d6353';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'GET only' }); }
  // Only the daily run sends. Anyone else is told how many pages are waiting.
  const daily = /^vercel-cron\//.test(req.headers['user-agent'] || '');
  try {
    const xml = await (await fetch(`${SITE}/sitemap.xml`, { cache: 'no-store' })).text();
    const from = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
    const urlList = [...xml.matchAll(/<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>/g)].filter((m) => m[1].startsWith(`${SITE}/`) && m[2].slice(0, 10) >= from).map((m) => m[1]);
    if (!daily || !urlList.length) return res.status(200).json({ sent: 0, waiting: urlList.length });
    const answer = await fetch('https://api.indexnow.org/indexnow', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify({ host: 'www.cochranfilms.com', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList }) });
    return res.status(200).json({ sent: answer.ok ? urlList.length : 0, status: answer.status });
  } catch {
    return res.status(502).json({ error: 'Could not reach the sitemap or IndexNow' });
  }
}
