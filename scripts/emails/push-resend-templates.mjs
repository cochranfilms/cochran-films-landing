#!/usr/bin/env node
/**
 * Push every site email design to Resend's Templates library.
 *   RESEND_API_KEY=re_... node scripts/emails/push-resend-templates.mjs
 * The same push runs from /admin (account menu → Push email templates to Resend).
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { pushAllTemplates } = require('../../public/api/_lib/email/push-templates.js');

if (!process.env.RESEND_API_KEY) {
  console.error('Set RESEND_API_KEY first.');
  process.exit(1);
}

const summary = await pushAllTemplates();
for (const row of summary.results) {
  console.log(row.error ? `✗ ${row.alias}: ${row.error}` : `✓ ${row.alias} ${row.created ? 'created' : 'updated'}${row.published ? ' and published' : ''}`);
}
console.log(`\n${summary.ok} pushed, ${summary.failed} failed.`);
process.exit(summary.failed ? 1 : 0);
