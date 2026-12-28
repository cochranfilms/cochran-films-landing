/**
 * The Cochran Films email design: the website's black header and gold accent around a clean white
 * card. Built for every mail app:
 *  - tables and inline styles only, so Gmail, Outlook, Apple Mail and Yahoo render it the same;
 *  - a fixed 600px frame for Outlook on Windows (which reads no CSS widths) and a fluid one elsewhere;
 *  - buttons that are real links with an Outlook (VML) twin, so they show everywhere;
 *  - every color set as both a bgcolor attribute and a style, and the page declared light, so dark
 *    mode in Apple Mail and Outlook keeps the design instead of inverting it at random;
 *  - phone layout from one media query; the email still reads well where media queries are ignored.
 *
 * Template values use {{name}} (text), {{{name}}} (HTML we built) and {{#name}}…{{/name}} (only
 * when set). See render.js.
 */

const SITE = 'https://www.cochranfilms.com';
/** Inboxes keep a picture by its address. Raise this when his pictures change, so new emails show the new ones. */
const LOOK = 3;
const LOGO = `${SITE}/assets/email/cochran-films-logo-white.png`;
const PHONE = '(470) 420-2169';
const PHONE_TEL = '+14704202169';
const STUDIO_EMAIL = 'info@cochranfilms.com';
/** Flare opens every email, in a pose that says what it is about. Pictures: /assets/email/flare-<template>.jpg (scripts/site/mail.mjs) */
const FLARE = {
  'contact-studio': 'Flare on a call, telling you someone reached out',
  'contact-confirmation': 'Flare with a hand to his ear, listening',
  'journal-new-subscriber': 'Flare waving hello',
  'roster-studio': 'Flare with both arms open, introducing someone',
  'roster-confirmation': 'Flare cheering with both hands up',
  'package-invoice': 'Flare holding a clapperboard that says Your invoice',
  'subscription-invoice': 'Flare pointing down at your plan',
  'payment-receipt': 'Flare giving a thumbs up',
  'payment-failed': 'Flare with his hands over his mouth',
  'invoice-overdue': 'Flare with a hand on his chin, thinking',
  'package-studio': 'Flare getting to work',
  'payment-studio': 'Flare standing proud with his hands on his hips',
  'brand-invoice': 'Flare pointing the way',
  'brand-started': 'Flare holding a clapperboard that says Lights. Camera.',
  'brand-second-half': 'Flare waving you in to see what’s finished',
  'brand-yours': 'Flare cheering with both hands up',
  'journal-issue': 'Flare sitting down with something to read',
  'journal-unsubscribed': 'Flare heading out for a walk',
};
const ADDRESS = 'Cochran Films LLC · Douglasville, GA 30134';

const C = {
  page: '#f2f2f4',
  card: '#ffffff',
  ink: '#0b0b0c',
  text: '#1d1d1f',
  body: '#3a3a3c',
  soft: '#6e6e73',
  faint: '#8e8e93',
  line: '#e5e5ea',
  panel: '#f5f5f7',
  gold: '#ffb200',
  goldText: '#8a5a00',
  goldWash: '#fff7e0',
  red: '#b42318',
  redWash: '#fef3f2',
  green: '#067647',
  greenWash: '#ecfdf3',
};

const FONT = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Helvetica, Arial, sans-serif";
const MONO = "'SF Mono', Menlo, Consolas, 'Courier New', monospace";

function head(title) {
  return `<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="X-UA-Compatible" content="IE=edge">
<meta name="x-apple-disable-message-reformatting">
<meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${title}</title>
<!--[if mso]>
<noscript><xml><o:OfficeDocumentSettings><o:AllowPNG/><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml></noscript>
<style>table,td,div,h1,p,a{font-family:Arial,Helvetica,sans-serif !important;}</style>
<![endif]-->
<style>
:root{color-scheme:light;supported-color-schemes:light;}
body,table,td,p,a,li{-webkit-text-size-adjust:100%;-ms-text-size-adjust:100%;}
table,td{mso-table-lspace:0pt;mso-table-rspace:0pt;border-collapse:collapse;}
img{-ms-interpolation-mode:bicubic;border:0;outline:none;text-decoration:none;display:block;}
a{text-decoration:none;}
a[x-apple-data-detectors]{color:inherit !important;text-decoration:none !important;font-size:inherit !important;font-family:inherit !important;font-weight:inherit !important;line-height:inherit !important;}
u + #body a{color:inherit;text-decoration:none;font-size:inherit;font-family:inherit;font-weight:inherit;line-height:inherit;}
#MessageViewBody a{color:inherit;text-decoration:none;font-size:inherit;font-family:inherit;font-weight:inherit;line-height:inherit;}
.cf-link{color:${C.text} !important;text-decoration:underline !important;}
@media only screen and (max-width:620px){
  .cf-outer{padding:0 !important;}
  .cf-card{border-radius:0 !important;}
  .cf-pad{padding-left:24px !important;padding-right:24px !important;}
  .cf-hero{padding-top:28px !important;padding-bottom:8px !important;}
  .cf-h1{font-size:26px !important;line-height:32px !important;}
  .cf-amount{font-size:34px !important;line-height:40px !important;}
  .cf-stack{display:block !important;width:100% !important;box-sizing:border-box !important;}
  .cf-label{padding-bottom:2px !important;border-bottom:0 !important;}
  .cf-value{padding-top:0 !important;text-align:left !important;}
  .cf-btn,.cf-btn a{display:block !important;width:100% !important;box-sizing:border-box !important;text-align:center !important;}
  .cf-hide-sm{display:none !important;max-height:0 !important;overflow:hidden !important;mso-hide:all !important;}
  .cf-img{width:100% !important;height:auto !important;}
  .cf-foot{padding-left:24px !important;padding-right:24px !important;}
}
</style>
</head>`;
}

function preheader(text) {
  const filler = '&#8204;&nbsp;'.repeat(60);
  return `<div data-preheader style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;color:${C.page};">${text}${filler}</div>`;
}

/**
 * A whole email. `label` sits in the header beside the logo ("Invoice", "Project inquiry").
 * `flare` is the template's key: it picks the picture under the header (see FLARE).
 * `footerNote` explains why the person got it; the journal passes its unsubscribe line.
 */
function emailDocument({ title, preheaderText, label, flare, body, footerNote = '', footerLinks = '' }) {
  if (!FLARE[flare]) throw new Error(`No picture of Flare for the "${flare}" email.`);
  const links = footerLinks || `<a href="${SITE}" style="color:${C.soft};text-decoration:underline;">cochranfilms.com</a> &nbsp;·&nbsp; <span style="color:${C.soft};white-space:nowrap;">${PHONE}</span> &nbsp;·&nbsp; <a href="mailto:${STUDIO_EMAIL}" style="color:${C.soft};text-decoration:underline;">${STUDIO_EMAIL}</a>`;
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
${head(title)}
<body id="body" style="margin:0;padding:0;width:100%;background-color:${C.page};" bgcolor="${C.page}">
${preheader(preheaderText)}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.page}" style="width:100%;background-color:${C.page};">
<tr><td align="center" class="cf-outer" style="padding:32px 12px 40px;">
<!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" align="center"><tr><td><![endif]-->
<table role="presentation" class="cf-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;border-radius:18px;overflow:hidden;background-color:${C.card};" bgcolor="${C.card}">
  <tr>
    <td class="cf-pad" bgcolor="${C.ink}" style="background-color:${C.ink};padding:26px 40px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td valign="middle" style="width:150px;">
            <a href="${SITE}" style="text-decoration:none;"><img src="${LOGO}" width="132" height="57" alt="Cochran Films" style="display:block;width:132px;height:auto;max-width:132px;border:0;color:#ffffff;font-family:${FONT};font-size:18px;font-weight:700;"></a>
          </td>
          <td valign="middle" align="right" style="font-family:${FONT};font-size:11px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#b5b5ba;">${label}</td>
        </tr>
      </table>
    </td>
  </tr>
  <tr>
    <td align="center" bgcolor="${C.ink}" style="background-color:${C.ink};padding:0;font-size:0;line-height:0;">
      <img class="cf-img" src="${SITE}/assets/email/flare-${flare}.jpg?v=${LOOK}" width="600" height="220" alt="${FLARE[flare]}" style="display:block;width:100%;max-width:600px;height:auto;border:0;color:#b5b5ba;font-family:${FONT};font-size:14px;line-height:20px;">
    </td>
  </tr>
  <tr><td height="3" bgcolor="${C.gold}" style="height:3px;line-height:3px;font-size:0;background-color:${C.gold};">&nbsp;</td></tr>
  <tr>
    <td class="cf-pad cf-hero" bgcolor="${C.card}" style="background-color:${C.card};padding:40px 40px 12px;">
${body}
    </td>
  </tr>
  <tr>
    <td class="cf-pad" bgcolor="${C.card}" style="background-color:${C.card};padding:8px 40px 36px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td></tr></table>
      <p style="margin:22px 0 0;font-family:${FONT};font-size:15px;line-height:22px;color:${C.text};font-weight:600;">Cochran Films</p>
      <p style="margin:2px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.soft};">Video, photo, web and brand production · Atlanta</p>
    </td>
  </tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
  <tr>
    <td class="cf-foot" align="center" style="padding:22px 40px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${C.soft};">
      ${links}
    </td>
  </tr>
  <tr>
    <td class="cf-foot" align="center" style="padding:10px 40px 0;font-family:${FONT};font-size:12px;line-height:19px;color:${C.faint};">
      ${ADDRESS}${footerNote ? `<br>${footerNote}` : ''}
    </td>
  </tr>
</table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr>
</table>
</body>
</html>`;
}

/* ---------- Building blocks ---------- */

function kicker(text, color = C.goldText) {
  return `<p style="margin:0 0 12px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${color};">${text}</p>`;
}

function heading(text) {
  return `<h1 class="cf-h1" style="margin:0 0 14px;font-family:${FONT};font-size:30px;line-height:36px;font-weight:800;letter-spacing:-0.5px;color:${C.text};">${text}</h1>`;
}

function paragraph(text, { size = 16, color = C.body, margin = '0 0 24px' } = {}) {
  return `<p style="margin:${margin};font-family:${FONT};font-size:${size}px;line-height:${Math.round(size * 1.6)}px;color:${color};">${text}</p>`;
}

function sectionTitle(text) {
  return `<p style="margin:8px 0 12px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.soft};">${text}</p>`;
}

/**
 * Label/value rows in a soft panel. Each row: [label, valueHtml, optionalVariableName].
 * With a variable name the row is shown only when that value is set.
 */
function details(rows, { margin = '0 0 28px' } = {}) {
  const visible = rows.filter(Boolean);
  const body = visible
    .map(([label, value, onlyIf], index) => {
      const border = index < visible.length - 1 ? `border-bottom:1px solid ${C.line};` : '';
      const row = `<tr>
          <td class="cf-stack cf-label" valign="top" width="38%" style="padding:13px 12px 13px 0;${border}font-family:${FONT};font-size:13px;line-height:20px;color:${C.soft};">${label}</td>
          <td class="cf-stack cf-value" valign="top" style="padding:13px 0;${border}font-family:${FONT};font-size:15px;line-height:22px;color:${C.text};font-weight:600;word-break:break-word;">${value}</td>
        </tr>`;
      return onlyIf ? `{{#${onlyIf}}}${row}{{/${onlyIf}}}` : row;
    })
    .join('\n');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.panel}" style="margin:${margin};background-color:${C.panel};border-radius:14px;">
    <tr><td style="padding:6px 22px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        ${body}
      </table>
    </td></tr>
  </table>`;
}

/** A bulletproof button: a real link everywhere, drawn with VML in Outlook on Windows. */
function button(label, href, { width = 260, dark = true } = {}) {
  const bg = dark ? C.text : C.card;
  const fg = dark ? '#ffffff' : C.text;
  const border = dark ? C.text : '#c7c7cc';
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" class="cf-btn" style="margin:0 0 12px;border-collapse:separate;">
    <tr>
      <td align="center" bgcolor="${bg}" style="border-radius:12px;background-color:${bg};border:1px solid ${border};">
        <!--[if mso]>
        <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${href}" style="height:50px;v-text-anchor:middle;width:${width}px;" arcsize="24%" strokecolor="${border}" fillcolor="${bg}">
          <w:anchorlock/>
          <center style="color:${fg};font-family:Arial,Helvetica,sans-serif;font-size:16px;font-weight:bold;">${label}</center>
        </v:roundrect>
        <![endif]-->
        <!--[if !mso]><!-- -->
        <a href="${href}" target="_blank" style="display:inline-block;padding:15px 30px;font-family:${FONT};font-size:16px;line-height:20px;font-weight:700;color:${fg};text-decoration:none;border-radius:12px;mso-hide:all;">${label}</a>
        <!--<![endif]-->
      </td>
    </tr>
  </table>`;
}

function smallNote(text, margin = '0 0 28px') {
  return `<p style="margin:${margin};font-family:${FONT};font-size:13px;line-height:20px;color:${C.soft};">${text}</p>`;
}

/** The big number on money emails. `tone` is gold (due), red (failed/overdue) or green (paid). */
function amountPanel({ label, amount, sub, tone = 'gold' }) {
  const wash = tone === 'red' ? C.redWash : tone === 'green' ? C.greenWash : C.goldWash;
  const edge = tone === 'red' ? '#f3c7c2' : tone === 'green' ? '#b5e3cd' : '#f5d98a';
  const labelColor = tone === 'red' ? C.red : tone === 'green' ? C.green : C.goldText;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${wash}" style="margin:0 0 24px;background-color:${wash};border:1px solid ${edge};border-radius:14px;border-collapse:separate;">
    <tr><td style="padding:22px 24px;">
      <p style="margin:0 0 6px;font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${labelColor};">${label}</p>
      <p class="cf-amount" style="margin:0;font-family:${FONT};font-size:40px;line-height:46px;font-weight:800;letter-spacing:-1px;color:${C.text};">${amount}</p>
      ${sub ? `<p style="margin:6px 0 0;font-family:${FONT};font-size:14px;line-height:21px;color:${C.body};">${sub}</p>` : ''}
    </td></tr>
  </table>`;
}

/** The line items: `{{{services_html}}}` rows from buildServicesHtml, then the total. */
function servicesTable({ totalLabel = 'Total', totalVar = 'total_amount' } = {}) {
  return `{{#services_html}}${sectionTitle('Your package')}
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;border:1px solid ${C.line};border-radius:14px;border-collapse:separate;">
    <tr>
      <td style="padding:12px 18px;border-bottom:1px solid ${C.line};font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.soft};">Service</td>
      <td align="right" style="padding:12px 18px;border-bottom:1px solid ${C.line};font-family:${FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:${C.soft};">Amount</td>
    </tr>
    {{{services_html}}}
    <tr>
      <td style="padding:16px 18px;font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${C.text};">${totalLabel}</td>
      <td align="right" style="padding:16px 18px;font-family:${FONT};font-size:17px;line-height:22px;font-weight:800;color:${C.text};">{{${totalVar}}}</td>
    </tr>
  </table>{{/services_html}}`;
}

/** A quoted message (the client's own words) on a soft gold card. */
function messageBlock(htmlVar) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.goldWash}" style="margin:0 0 28px;background-color:${C.goldWash};border-radius:14px;border-collapse:separate;">
    <tr><td style="padding:18px 22px;font-family:${FONT};font-size:15px;line-height:24px;color:${C.body};word-break:break-word;">{{{${htmlVar}}}}</td></tr>
  </table>`;
}

/** Numbered next steps, the first one highlighted. */
function steps(items) {
  const rows = items
    .map(([title, text], index) => {
      const first = index === 0;
      return `<tr>
        <td valign="top" width="44" style="padding:0 0 18px;">
          <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;"><tr>
            <td align="center" valign="middle" width="30" height="30" bgcolor="${first ? C.text : C.card}" style="width:30px;height:30px;border-radius:15px;background-color:${first ? C.text : C.card};border:1px solid ${first ? C.text : '#d2d2d7'};font-family:${FONT};font-size:13px;line-height:30px;font-weight:700;color:${first ? C.gold : C.text};">${index + 1}</td>
          </tr></table>
        </td>
        <td valign="top" style="padding:3px 0 18px;">
          <p style="margin:0 0 3px;font-family:${FONT};font-size:15px;line-height:22px;font-weight:700;color:${C.text};">${title}</p>
          <p style="margin:0;font-family:${FONT};font-size:14px;line-height:21px;color:${C.soft};">${text}</p>
        </td>
      </tr>`;
    })
    .join('\n');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 16px;">${rows}</table>`;
}

/** A soft promo card (journal, roster). */
function promoCard({ eyebrow, title, text, linkLabel, href }) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${C.panel}" style="margin:0 0 16px;background-color:${C.panel};border-radius:14px;">
    <tr><td style="padding:22px 24px;">
      <p style="margin:0 0 6px;font-family:${FONT};font-size:11px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.goldText};">${eyebrow}</p>
      <p style="margin:0 0 6px;font-family:${FONT};font-size:18px;line-height:24px;font-weight:800;color:${C.text};">${title}</p>
      <p style="margin:0 0 12px;font-family:${FONT};font-size:14px;line-height:22px;color:${C.body};">${text}</p>
      <a href="${href}" style="font-family:${FONT};font-size:14px;line-height:20px;font-weight:700;color:${C.text};text-decoration:underline;">${linkLabel} &rarr;</a>
    </td></tr>
  </table>`;
}

function link(label, href) {
  return `<a href="${href}" class="cf-link" style="color:${C.text};text-decoration:underline;">${label}</a>`;
}

function mono(text) {
  return `<span style="font-family:${MONO};font-size:14px;letter-spacing:0.3px;">${text}</span>`;
}

/** Inline styles for the service rows built in code (stripe-package-shared.js). */
const SERVICE_ROW = {
  cell: `padding:14px 18px;border-bottom:1px solid ${C.line};font-family:${FONT};`,
  name: `margin:0;font-family:${FONT};font-size:15px;line-height:22px;font-weight:600;color:${C.text};`,
  detail: `margin:2px 0 0;font-family:${FONT};font-size:13px;line-height:19px;color:${C.soft};`,
  amount: `padding:14px 18px;border-bottom:1px solid ${C.line};font-family:${FONT};font-size:15px;line-height:22px;font-weight:600;color:${C.text};white-space:nowrap;`,
  empty: `padding:14px 18px;border-bottom:1px solid ${C.line};font-family:${FONT};font-size:14px;line-height:20px;color:${C.soft};`,
};

module.exports = {
  SITE,
  PHONE,
  PHONE_TEL,
  STUDIO_EMAIL,
  COLORS: C,
  FONT,
  emailDocument,
  kicker,
  heading,
  paragraph,
  sectionTitle,
  details,
  button,
  smallNote,
  amountPanel,
  servicesTable,
  messageBlock,
  steps,
  promoCard,
  link,
  mono,
  SERVICE_ROW,
};
