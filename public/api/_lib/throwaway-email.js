/**
 * Throwaway and placeholder addresses (example.com, test.com, mailinator.com, …).
 * Nobody can be reached there, so a form sent from one is a bot or a probe.
 * Same idea and list as Creator Collective's src/lib/auth/throwawayEmail.ts,
 * plus the reserved test TLDs (.test, .example, .invalid, .localhost, .local).
 *
 * The leading underscore on api/_lib keeps Vercel from deploying this as a function.
 */

const THROWAWAY_EMAIL_MESSAGE =
  'Please use your real email address. Throwaway and test addresses can’t be used here.';

const DISPOSABLE_DOMAINS = new Set([
  // Placeholder / documentation domains
  'example.com', 'example.org', 'example.net', 'example.edu', 'test.com', 'test.net', 'test.org',
  'yourdomain.com', 'yourcompany.com', 'fakeemail.com', 'noemail.com', 'nomail.com',
  // Disposable inbox services (same as the CCA list)
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.net', 'sharklasers.com', 'grr.la', '10minutemail.com',
  '10minutemail.net', 'tempmail.com', 'temp-mail.org', 'temp-mail.io', 'tempmail.net', 'throwawaymail.com',
  'yopmail.com', 'yopmail.net', 'getnada.com', 'nada.email', 'trashmail.com', 'trashmail.de', 'dispostable.com',
  'maildrop.cc', 'mailnesia.com', 'mintemail.com', 'mohmal.com', 'fakeinbox.com', 'emailondeck.com',
  'spamgourmet.com', 'mailcatch.com', 'moakt.com', 'tempinbox.com', 'burnermail.io', 'mytemp.email',
  'tempr.email', 'discard.email', 'inboxkitten.com', 'mailpoof.com', 'linshiyouxiang.net', 'emltmp.com',
  // A few more common ones
  'guerrillamailblock.com', 'guerrillamail.org', 'guerrillamail.biz', 'spam4.me', 'pokemail.net',
  'tempail.com', 'tempmailo.com', 'temp-mail.net', 'getairmail.com', 'mailtemp.net', 'minuteinbox.com',
  'dropmail.me', '1secmail.com', '1secmail.net', '1secmail.org', 'mail.tm', 'mail.gw', 'tmpmail.org',
  'tmpmail.net', 'trashmail.net', 'trash-mail.com', 'mailnull.com', 'spambox.us', 'mvrht.net',
]);

/** Reserved for testing and docs (RFC 2606 / 6761); never a real inbox. */
const RESERVED_TLDS = new Set(['test', 'example', 'invalid', 'localhost', 'local']);

function normalizeEmail(value) {
  return String(value ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .trim()
    .toLowerCase();
}

/** True for an address on a throwaway domain or any subdomain of one (e.g. mail.example.com). */
function isThrowawayEmail(email) {
  const value = normalizeEmail(email);
  const at = value.lastIndexOf('@');
  if (at < 0) return false;
  let domain = value.slice(at + 1).replace(/\.+$/, '');
  if (!domain) return false;

  const tld = domain.split('.').pop();
  if (RESERVED_TLDS.has(tld)) return true;

  while (domain.includes('.')) {
    if (DISPOSABLE_DOMAINS.has(domain)) return true;
    domain = domain.slice(domain.indexOf('.') + 1);
  }
  return false;
}

module.exports = {
  THROWAWAY_EMAIL_MESSAGE,
  DISPOSABLE_DOMAINS,
  isThrowawayEmail,
  normalizeEmail,
};
