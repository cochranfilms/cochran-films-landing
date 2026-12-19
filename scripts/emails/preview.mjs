#!/usr/bin/env node
/** Writes every email, filled with sample values, to email-previews/ for a browser check. */
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { TEMPLATES, SAMPLE } = require('../../public/api/_lib/email/templates.js');
const { buildEmail } = require('../../public/api/_lib/email/send.js');
const { buildServicesHtml } = require('../../public/api/stripe/stripe-package-shared.js');

const out = process.argv[2] || 'email-previews';
mkdirSync(out, { recursive: true });
const params = {
  ...SAMPLE,
  services_html: buildServicesHtml([
    { name: 'Cinematic launch film', duration: 'Up to 60 seconds · 1 shoot day', price: 1850, quantity: 1 },
    { name: 'Social cut-downs', duration: '15s and 30s, vertical and square', price: 300, quantity: 2 },
  ]),
};
for (const key of Object.keys(TEMPLATES)) {
  const email = buildEmail(key, params);
  writeFileSync(`${out}/${key}.html`, email.html);
  writeFileSync(`${out}/${key}.txt`, `Subject: ${email.subject}\n\n${email.text}\n`);
}
console.log(`Wrote ${Object.keys(TEMPLATES).length} previews to ${out}/`);
