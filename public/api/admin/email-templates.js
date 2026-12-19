/**
 * POST /api/admin/email-templates (signed-in admin only)
 * Pushes every site email design to Resend's Templates library and publishes it.
 * Uses the RESEND_API_KEY already set in Vercel.
 */
const { requireAdmin } = require('./lib/session');
const { isResendConfigured } = require('../_lib/email/resend');
const { pushAllTemplates } = require('../_lib/email/push-templates');

async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!requireAdmin(req, res)) return undefined;
  if (!isResendConfigured()) {
    return res.status(503).json({ error: 'RESEND_API_KEY is not set in Vercel. Add it, redeploy, and try again.' });
  }
  try {
    const summary = await pushAllTemplates();
    const status = summary.ok === 0 ? 502 : 200;
    return res.status(status).json(summary);
  } catch (error) {
    console.error('Resend template push failed:', error.message);
    return res.status(500).json({ error: error.message || 'Could not push the email templates.' });
  }
}

module.exports = handler;
