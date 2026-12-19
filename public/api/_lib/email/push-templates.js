/**
 * Pushes every site email (templates.js) to Resend's Templates library, the same way the
 * Creator Collective app does: create or update by alias, then publish.
 *
 * Resend only accepts {{{NAME}}} and wants each name declared (at most 50). So {{name}} becomes
 * {{{name}}}; a name a template uses both as text and as HTML travels as {{{name__text}}} where
 * it is text. Show-or-hide blocks ({{#name}}...{{/name}}) pass through untouched.
 *
 * Sending does not depend on these copies: the site fills the same designs in code. The copies
 * are there to preview, test-send and keep the designs in one place.
 */
const { TEMPLATES, SAMPLE } = require('./templates');
const { resendRequest, publishTemplate, createTemplate, updateTemplate } = require('./resend');

const TEXT_SUFFIX = '__text';
const TOKEN = /\{\{\{\s*(\w+)\s*\}\}\}|\{\{\s*(\w+)\s*\}\}/g;

function encodeForResend(html) {
  const raw = new Set();
  for (const match of html.matchAll(TOKEN)) if (match[1]) raw.add(match[1]);
  const keys = new Set();
  const encoded = html.replace(TOKEN, (_all, rawName, textName) => {
    const key = rawName || (raw.has(textName) ? `${textName}${TEXT_SUFFIX}` : textName);
    keys.add(key);
    return `{{{${key}}}}`;
  });
  for (const match of html.matchAll(/\{\{[#^]\s*(\w+)\s*\}\}/g)) keys.add(match[1]);
  if (keys.size > 50) throw new Error(`An email uses ${keys.size} different values; Resend allows 50.`);
  return { html: encoded, variables: Array.from(keys).sort() };
}

function aliasFor(key) {
  return `cf-${key}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 80);
}

function fallbackFor(key) {
  const name = key.endsWith(TEXT_SUFFIX) ? key.slice(0, -TEXT_SUFFIX.length) : key;
  const value = SAMPLE[name];
  return value === undefined || value === null ? '' : String(value).slice(0, 2000);
}

/** What Resend stores for one template. */
function resendPayload(key, { from } = {}) {
  const template = TEMPLATES[key];
  const body = encodeForResend(template.html);
  const subject = encodeForResend(template.subject);
  const variables = Array.from(new Set([...body.variables, ...subject.variables])).sort();
  return {
    name: `Cochran Films · ${template.name}`.slice(0, 50),
    alias: aliasFor(key),
    subject: subject.html,
    html: body.html,
    ...(from ? { from: `${template.fromName || 'Cochran Films'} <${from}>` } : {}),
    reply_to: 'info@cochranfilms.com',
    variables: variables.map((name) => ({ key: name, type: 'string', fallback_value: fallbackFor(name) })),
  };
}

async function findTemplate(alias) {
  try {
    return await resendRequest('GET', `/templates/${encodeURIComponent(alias)}`, undefined, { attempts: 2 });
  } catch (error) {
    if (error.status === 404) return null;
    throw error;
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @returns {{ results: Array<{ key, alias, id?, created?, published?, error? }>, ok: number, failed: number }}
 */
async function pushAllTemplates({ from = process.env.RESEND_FROM_EMAIL || 'hello@updates.cochranfilms.com', publish = true, only } = {}) {
  const keys = Object.keys(TEMPLATES).filter((key) => !only || only.includes(key));
  const results = [];
  for (const key of keys) {
    const payload = resendPayload(key, { from });
    try {
      const existing = await findTemplate(payload.alias);
      let id = existing && existing.id;
      if (id) await updateTemplate(id, payload);
      else id = (await createTemplate(payload)).id;
      if (publish) await publishTemplate(id);
      results.push({ key, alias: payload.alias, id, created: !existing, published: publish });
    } catch (error) {
      results.push({ key, alias: payload.alias, error: error.message });
    }
    await sleep(250); // Resend allows a few requests a second.
  }
  const failed = results.filter((row) => row.error).length;
  return { results, ok: results.length - failed, failed };
}

module.exports = { pushAllTemplates, resendPayload, encodeForResend, aliasFor };
