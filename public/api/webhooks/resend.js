/**
 * Resend webhook: https://www.cochranfilms.com/api/webhooks/resend
 *
 * Signed with Svix. Set RESEND_WEBHOOK_SECRET (whsec_...) in Vercel.
 * - email.bounced (permanent) and email.complained take the address off the journal list,
 *   so the letter stops going to a dead inbox or someone who marked it as spam.
 * - Invoices, receipts and replies to inquiries are never blocked by this.
 * Everything else is logged so it shows in the Vercel function logs.
 */
import crypto from 'node:crypto';
import { listSubscribers, normalizeEmail, unsubscribeSubscriber } from '../journal/lib/subscribers.js';

const TOLERANCE_SECONDS = 5 * 60;

async function readRawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  return Buffer.concat(chunks);
}

function header(req, name) {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : String(value || '');
}

/** Svix signature check: HMAC-SHA256 of "id.timestamp.body" with the base64 secret after "whsec_". */
export function verifySvixSignature({ secret, id, timestamp, signature, body, now = Date.now() }) {
  if (!secret || !id || !timestamp || !signature) return false;
  const seconds = Number(timestamp);
  if (!Number.isFinite(seconds) || Math.abs(now / 1000 - seconds) > TOLERANCE_SECONDS) return false;
  let key;
  try {
    key = Buffer.from(String(secret).trim().replace(/^whsec_/, ''), 'base64');
  } catch {
    return false;
  }
  if (!key.length) return false;
  const expected = crypto.createHmac('sha256', key).update(`${id}.${timestamp}.${body}`).digest();
  return signature
    .split(' ')
    .map((part) => part.split(',')[1])
    .filter(Boolean)
    .some((candidate) => {
      const given = Buffer.from(candidate, 'base64');
      return given.length === expected.length && crypto.timingSafeEqual(given, expected);
    });
}

function tagValue(tags, name) {
  if (!tags) return '';
  if (Array.isArray(tags)) return (tags.find((tag) => tag && tag.name === name) || {}).value || '';
  return tags[name] || '';
}

async function removeFromJournal(addresses, reason) {
  if (!addresses.length) return [];
  let subscribers = [];
  try {
    subscribers = (await listSubscribers()).items;
  } catch (error) {
    console.error('[resend-webhook] journal list unavailable:', error.message);
    return [];
  }
  const active = new Set(
    subscribers.filter((row) => row && row.status !== 'unsubscribed').map((row) => normalizeEmail(row.email))
  );
  const removed = [];
  for (const address of addresses) {
    const email = normalizeEmail(address);
    if (!active.has(email)) continue;
    await unsubscribeSubscriber(email);
    removed.push(email);
    console.warn(`[resend-webhook] removed a journal reader (${reason})`);
  }
  return removed;
}

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const secret = process.env.RESEND_WEBHOOK_SECRET;
  if (!secret) {
    console.error('[resend-webhook] RESEND_WEBHOOK_SECRET is not set');
    return res.status(503).json({ error: 'Webhook is not configured.' });
  }

  let raw;
  try {
    raw = (await readRawBody(req)).toString('utf8');
  } catch {
    raw = '';
  }
  if (!raw && req.body) raw = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);

  const valid = verifySvixSignature({
    secret,
    id: header(req, 'svix-id'),
    timestamp: header(req, 'svix-timestamp'),
    signature: header(req, 'svix-signature'),
    body: raw,
  });
  if (!valid) return res.status(401).json({ error: 'Invalid signature' });

  let event;
  try {
    event = JSON.parse(raw);
  } catch {
    return res.status(400).json({ error: 'Invalid JSON' });
  }

  const type = String(event.type || '');
  const data = event.data || {};
  const to = (Array.isArray(data.to) ? data.to : [data.to]).filter(Boolean);
  const category = tagValue(data.tags, 'category');
  const template = tagValue(data.tags, 'template');

  try {
    if (type === 'email.bounced') {
      const bounceType = String((data.bounce && data.bounce.type) || '').toLowerCase();
      if (bounceType && bounceType !== 'permanent') {
        console.info('[resend-webhook] soft bounce, nothing changed', { template });
        return res.status(200).json({ received: true, action: 'none' });
      }
      const removed = await removeFromJournal(to, 'hard bounce');
      console.warn('[resend-webhook] hard bounce', { template, category, removed: removed.length });
      return res.status(200).json({ received: true, action: removed.length ? 'removed-from-journal' : 'logged' });
    }
    if (type === 'email.complained') {
      const removed = await removeFromJournal(to, 'spam complaint');
      console.warn('[resend-webhook] spam complaint', { template, category, removed: removed.length });
      return res.status(200).json({ received: true, action: removed.length ? 'removed-from-journal' : 'logged' });
    }
    if (type === 'email.failed' || type === 'email.delivery_delayed') {
      console.warn(`[resend-webhook] ${type}`, { template, category, reason: data.failed && data.failed.reason });
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('[resend-webhook] handling failed:', error.message);
    return res.status(500).json({ error: 'Webhook handling failed' });
  }
}
