/**
 * The Resend REST API: sending email and managing stored templates.
 * https://resend.com/docs/api-reference
 */
const API = 'https://api.resend.com';

class ResendError extends Error {
  constructor(message, { status = 0, body = null, retryable = false } = {}) {
    super(message);
    this.name = 'ResendError';
    this.status = status;
    this.body = body;
    this.retryable = retryable;
  }
}

function apiKey() {
  return String(process.env.RESEND_API_KEY || '').trim();
}

function isResendConfigured() {
  return Boolean(apiKey());
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function resendRequest(method, path, body, { headers = {}, attempts = 3 } = {}) {
  const key = apiKey();
  if (!key) throw new ResendError('RESEND_API_KEY is not set.', { retryable: true });

  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    let response;
    try {
      response = await fetch(`${API}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json',
          'User-Agent': 'cochranfilms-site/1.0',
          ...headers,
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      lastError = new ResendError(`Resend could not be reached: ${error.message}`, { retryable: true });
      if (attempt < attempts) await sleep(400 * attempt);
      continue;
    }

    const text = await response.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: text };
    }
    if (response.ok) return data;

    const message = (data && (data.message || data.error)) || `HTTP ${response.status}`;
    const retryable = response.status === 429 || response.status >= 500;
    lastError = new ResendError(`Resend ${method} ${path} failed (${response.status}): ${message}`, {
      status: response.status,
      body: data,
      retryable,
    });
    if (!retryable || attempt === attempts) break;
    const wait = Number(response.headers.get('retry-after')) * 1000 || 700 * attempt;
    await sleep(Math.min(wait, 4000));
  }
  throw lastError;
}

/** Send one email. `message` is Resend's body: from, to, subject, html, text, reply_to, headers, tags. */
async function resendSend(message, { idempotencyKey } = {}) {
  const headers = idempotencyKey ? { 'Idempotency-Key': String(idempotencyKey).slice(0, 256) } : {};
  return resendRequest('POST', '/emails', message, { headers });
}

/* ---------------------------------------------------------------- Templates */

async function listTemplates() {
  const all = [];
  let after = '';
  for (let page = 0; page < 20; page += 1) {
    const query = `?limit=100${after ? `&after=${encodeURIComponent(after)}` : ''}`;
    const result = await resendRequest('GET', `/templates${query}`);
    const rows = (result && result.data) || [];
    all.push(...rows);
    if (!result || !result.has_more || rows.length === 0) break;
    after = rows[rows.length - 1].id;
  }
  return all;
}

const createTemplate = (template) => resendRequest('POST', '/templates', template);
const updateTemplate = (id, template) => resendRequest('PATCH', `/templates/${encodeURIComponent(id)}`, template);
const publishTemplate = (id) => resendRequest('POST', `/templates/${encodeURIComponent(id)}/publish`);

module.exports = {
  ResendError,
  isResendConfigured,
  resendRequest,
  resendSend,
  listTemplates,
  createTemplate,
  updateTemplate,
  publishTemplate,
};
