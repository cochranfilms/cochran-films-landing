const { requireAdmin } = require('./lib/session');
const { mergeRosterImports } = require('./lib/store');
const { parseHistoryRow, parsePaste } = require('./lib/roster');

const PASTE_LIMIT = 200000;

function historyUrl(page) {
  const url = new URL('https://api.emailjs.com/api/v1.1/history');
  url.searchParams.set('user_id', process.env.EMAILJS_PUBLIC_KEY || '');
  url.searchParams.set('accessToken', process.env.EMAILJS_PRIVATE_KEY || '');
  url.searchParams.set('page', String(page));
  url.searchParams.set('count', '100');
  return url;
}

async function readHistoryPage(page) {
  if (!process.env.EMAILJS_PUBLIC_KEY || !process.env.EMAILJS_PRIVATE_KEY) {
    const err = new Error('Email history is not configured.');
    err.status = 503;
    throw err;
  }
  const response = await fetch(historyUrl(page));
  const text = await response.text();
  if (!response.ok) {
    const err = new Error('Email history could not be read.');
    err.status = response.status === 401 || response.status === 403 ? 503 : 502;
    throw err;
  }
  try {
    return JSON.parse(text);
  } catch (_) {
    const err = new Error('Email history could not be read.');
    err.status = 502;
    throw err;
  }
}

async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!requireAdmin(req, res)) return undefined;

  const paste = String(req.body?.paste || '');
  const page = Math.max(1, Number(req.body?.page) || 1);

  try {
    if (paste.trim()) {
      if (paste.length > PASTE_LIMIT) {
        return res.status(400).json({ error: 'That paste is too long. Split it into smaller sections.' });
      }
      const people = parsePaste(paste);
      if (!people.length) {
        return res.status(400).json({ error: 'No roster applicants were found in that paste.' });
      }
      const saved = await mergeRosterImports(people);
      return res.status(200).json({
        added: saved.added,
        updated: saved.updated,
        unchanged: saved.unchanged,
        matched: people.length,
        done: true,
        nextPage: null,
      });
    }

    const history = await readHistoryPage(page);
    const rows = Array.isArray(history.rows) ? history.rows : [];
    const adminTemplateId = process.env.EMAILJS_ROSTER_ADMIN_TEMPLATE_ID || '';
    const people = [];
    let unread = 0;
    rows.forEach((row) => {
      const parsed = parseHistoryRow(row, adminTemplateId);
      if (!parsed) return;
      if (parsed.unread) {
        unread += 1;
        return;
      }
      if (parsed.person) people.push(parsed.person);
    });
    const saved = people.length
      ? await mergeRosterImports(people)
      : { added: 0, updated: 0, unchanged: 0 };
    const done = page >= 40 || Boolean(history.is_last_page) || rows.length === 0;
    return res.status(200).json({
      added: saved.added,
      updated: saved.updated,
      unchanged: saved.unchanged,
      matched: people.length,
      unread,
      scanned: rows.length,
      done,
      nextPage: done ? null : page + 1,
    });
  } catch (err) {
    console.error('Roster import failed:', err.message || err);
    const status = err.status || (err.code === 'STORE_UNCONFIGURED' ? 503 : 500);
    return res.status(status).json({ error: err.message || 'Could not import roster applicants.' });
  }
}

module.exports = handler;
