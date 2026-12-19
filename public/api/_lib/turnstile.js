/**
 * Cloudflare Turnstile check for the public forms (same approach as Creator Collective's
 * src/lib/server/turnstile.ts). The browser side is public/js/turnstile.js.
 *
 * Turned on in production once TURNSTILE_SECRET_KEY is set in Vercel. Until then, and on
 * preview and local runs, forms keep working without it and a warning is logged.
 * TURNSTILE_HOSTNAMES (comma separated) overrides the hostnames a token must come from.
 */

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const MAX_TOKEN_LENGTH = 2048;
const DEFAULT_HOSTNAMES = ['cochranfilms.com', 'www.cochranfilms.com', 'landing.cochranfilms.com'];

function isProduction() {
  return process.env.VERCEL_ENV === 'production';
}

function expectedHostnames() {
  const fromEnv = String(process.env.TURNSTILE_HOSTNAMES || '')
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter(Boolean);
  return new Set(fromEnv.length ? fromEnv : DEFAULT_HOSTNAMES);
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return forwarded || String(req.headers['x-real-ip'] || '').trim() || null;
}

function readTurnstileToken(body) {
  const value = body && (body.turnstileToken || body['cf-turnstile-response']);
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Resolves to { ok: true } or { ok: false, error } with a message fit to show the visitor.
 * `action` must match the action the widget was rendered with.
 */
async function verifyTurnstile(req, body, action) {
  const secret = String(process.env.TURNSTILE_SECRET_KEY || '').trim();
  if (!secret) {
    if (isProduction()) {
      console.error('[turnstile] TURNSTILE_SECRET_KEY is not set; the bot check is OFF.');
    }
    return { ok: true, skipped: true };
  }
  if (!isProduction()) {
    // Preview and local hosts are not on the widget's hostname list, so it cannot run there.
    return { ok: true, skipped: true };
  }

  const token = readTurnstileToken(body);
  if (!token || token.length > MAX_TOKEN_LENGTH) {
    return { ok: false, error: 'Please complete the security check above the button, then send again.' };
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secret);
    form.set('response', token);
    const ip = clientIp(req);
    if (ip) form.set('remoteip', ip);

    const response = await fetch(VERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form,
      signal: AbortSignal.timeout(10000),
    });
    const data = response.ok ? await response.json().catch(() => null) : null;
    const hostname = String((data && data.hostname) || '').toLowerCase();
    if (
      !data ||
      !data.success ||
      (action && data.action !== action) ||
      !expectedHostnames().has(hostname)
    ) {
      console.warn('[turnstile] rejected', {
        action,
        gotAction: data && data.action,
        hostname,
        codes: data && data['error-codes'],
      });
      return { ok: false, error: 'The security check did not pass. Please refresh the page and try again.' };
    }
    return { ok: true };
  } catch (error) {
    console.error('[turnstile] siteverify failed', error && error.message);
    return { ok: false, error: 'The security check could not run. Please try again in a moment.' };
  }
}

module.exports = { verifyTurnstile, readTurnstileToken };
