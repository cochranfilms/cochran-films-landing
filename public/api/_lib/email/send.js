/**
 * The one way the site sends email.
 *
 *   sendEmail('contact-confirmation', params, { to, legacyTemplateId })
 *
 * Resend first, from updates.cochranfilms.com, using the template designs in templates.js.
 * EmailJS (the old service) only as a fallback: when RESEND_API_KEY is not set, or Resend is down.
 * Nothing is sent to throwaway or placeholder addresses (example.com and the like).
 */
const { TEMPLATES } = require('./templates');
const { renderTemplate, renderSubject, htmlToText } = require('./render');
const { resendSend, isResendConfigured } = require('./resend');
const { isThrowawayEmail } = require('../throwaway-email');

const STUDIO_EMAIL = 'info@cochranfilms.com';

function senderAddress() {
  return String(process.env.RESEND_FROM_EMAIL || 'hello@updates.cochranfilms.com').trim();
}

/**
 * Where studio notifications go. Same inboxes as before the move to Resend:
 * inquiries to EMAILJS_CONTACT_TO_EMAIL, money notices to EMAILJS_ADMIN_EMAIL.
 * STUDIO_NOTIFY_EMAIL, when set, overrides both.
 */
function studioInbox(kind = 'contact') {
  const env = process.env;
  const order = kind === 'money'
    ? [env.STUDIO_NOTIFY_EMAIL, env.EMAILJS_ADMIN_EMAIL, env.EMAILJS_CONTACT_TO_EMAIL]
    : [env.STUDIO_NOTIFY_EMAIL, env.EMAILJS_CONTACT_TO_EMAIL, env.EMAILJS_ADMIN_EMAIL];
  return String(order.find((value) => value && String(value).trim()) || STUDIO_EMAIL).trim();
}

function cleanTag(value) {
  return String(value || '').replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 256) || 'none';
}

function isEmailJsConfigured(templateId) {
  return Boolean(process.env.EMAILJS_SERVICE_ID && process.env.EMAILJS_PUBLIC_KEY && templateId);
}

async function sendViaEmailJs(templateId, params) {
  const body = {
    service_id: process.env.EMAILJS_SERVICE_ID,
    template_id: templateId,
    user_id: process.env.EMAILJS_PUBLIC_KEY,
    template_params: params,
  };
  if (process.env.EMAILJS_PRIVATE_KEY) body.accessToken = process.env.EMAILJS_PRIVATE_KEY;
  const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`EmailJS failed (${response.status}): ${text}`);
  }
}

/** The finished email for a template key: { subject, html, text }. */
function buildEmail(templateKey, params = {}) {
  const template = TEMPLATES[templateKey];
  if (!template) throw new Error(`Unknown email template "${templateKey}".`);
  const html = renderTemplate(template.html, params);
  return { template, subject: renderSubject(template.subject, params), html, text: htmlToText(html) };
}

/**
 * @param {string} templateKey   a key of TEMPLATES
 * @param {object} params        the template values (the same names the EmailJS templates used)
 * @param {object} options
 *   to                  recipient; defaults to params.to_email, or the studio inbox for studio emails
 *   replyTo             defaults to params.reply_to, then info@cochranfilms.com
 *   legacyTemplateId    the EmailJS template to fall back on
 *   idempotencyKey      Resend skips a repeat with the same key for 24 hours
 *   headers             extra headers (List-Unsubscribe for the journal)
 *   required            throw when nothing could send it (default true)
 * @returns {{ ok?: true, provider?: string, id?: string, skipped?: true, reason?: string }}
 */
async function sendEmail(templateKey, params = {}, options = {}) {
  const template = TEMPLATES[templateKey];
  if (!template) throw new Error(`Unknown email template "${templateKey}".`);
  const required = options.required !== false;

  const to = String(options.to || (template.audience === 'studio' ? studioInbox(template.group === 'money' ? 'money' : 'contact') : params.to_email) || '').trim();
  if (!to) {
    if (required) throw new Error(`No recipient for the "${templateKey}" email.`);
    return { skipped: true, reason: 'no-recipient' };
  }
  if (isThrowawayEmail(to)) {
    console.warn('[email] skipped a throwaway recipient', { template: templateKey });
    return { skipped: true, reason: 'throwaway-recipient' };
  }

  const replyTo = String(options.replyTo || params.reply_to || STUDIO_EMAIL).trim();
  const legacyTemplateId = options.legacyTemplateId || '';

  if (isResendConfigured()) {
    try {
      const email = buildEmail(templateKey, params);
      const result = await resendSend(
        {
          from: `${options.fromName || template.fromName || 'Cochran Films'} <${senderAddress()}>`,
          to: [to],
          reply_to: replyTo && !isThrowawayEmail(replyTo) ? [replyTo] : [STUDIO_EMAIL],
          subject: email.subject,
          html: email.html,
          text: email.text,
          headers: options.headers || undefined,
          tags: [
            { name: 'category', value: cleanTag(template.group) },
            { name: 'template', value: cleanTag(templateKey) },
          ],
        },
        { idempotencyKey: options.idempotencyKey }
      );
      return { ok: true, provider: 'resend', id: result && result.id };
    } catch (error) {
      // A rejected message (bad address, unverified domain) will not get better on EmailJS.
      if (!error.retryable || !isEmailJsConfigured(legacyTemplateId)) throw error;
      console.error('[email] Resend failed, falling back to EmailJS', { template: templateKey, error: error.message });
    }
  }

  if (isEmailJsConfigured(legacyTemplateId)) {
    await sendViaEmailJs(legacyTemplateId, { ...params, to_email: to, reply_to: replyTo });
    return { ok: true, provider: 'emailjs' };
  }

  const reason = isResendConfigured() ? 'resend-failed' : 'no-email-provider';
  console.warn('[email] not sent: no email service is configured', { template: templateKey });
  if (required) throw new Error('Email is not configured: set RESEND_API_KEY in Vercel.');
  return { skipped: true, reason };
}

/** True when some email service can send (Resend, or EmailJS with this template). */
function canSendEmail(legacyTemplateId) {
  return isResendConfigured() || isEmailJsConfigured(legacyTemplateId);
}

module.exports = { sendEmail, buildEmail, canSendEmail, studioInbox, senderAddress, STUDIO_EMAIL };
