/**
 * Fills an email template. Same syntax as the EmailJS templates the site used before:
 *   {{name}}             the value as text (HTML-escaped)
 *   {{{name}}}           the value as HTML, already safe (built by our own code)
 *   {{#name}}...{{/name}} shown only when the value is set
 *   {{^name}}...{{/name}} shown only when the value is empty
 */

const SECTION = /\{\{([#^])\s*(\w+)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/g;
const RAW = /\{\{\{\s*(\w+)\s*\}\}\}/g;
const TEXT = /\{\{\s*(\w+)\s*\}\}/g;

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSet(value) {
  if (value === undefined || value === null || value === false) return false;
  return String(value).trim() !== '';
}

function renderTemplate(template, params = {}) {
  let out = String(template || '');
  // Sections first, repeatedly, so a block inside a block is handled too.
  for (let pass = 0; pass < 4; pass += 1) {
    const next = out.replace(SECTION, (_all, kind, name, inner) => {
      const show = kind === '#' ? isSet(params[name]) : !isSet(params[name]);
      return show ? inner : '';
    });
    if (next === out) break;
    out = next;
  }
  out = out.replace(RAW, (_all, name) => (isSet(params[name]) ? String(params[name]) : ''));
  out = out.replace(TEXT, (_all, name) => escapeHtml(isSet(params[name]) ? params[name] : ''));
  return out;
}

/** A subject line: values as plain text, on one line. */
function renderSubject(template, params = {}) {
  const filled = String(template || '')
    .replace(SECTION, (_all, kind, name, inner) => ((kind === '#') === isSet(params[name]) ? inner : ''))
    .replace(RAW, (_all, name) => (isSet(params[name]) ? String(params[name]) : ''))
    .replace(TEXT, (_all, name) => (isSet(params[name]) ? String(params[name]) : ''));
  return filled.replace(/[\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').replace(/\s+([·|])\s*$/, '').trim();
}

const ENTITIES = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&nbsp;': ' ', '&middot;': '·', '&rarr;': '→', '&times;': '×', '&zwnj;': '' };

/** Plain-text twin of an HTML email, sent alongside it (spam filters and text-only readers like it). */
function htmlToText(html) {
  let text = String(html || '')
    .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
    .replace(/<head[\s\S]*?<\/head>/i, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<div[^>]*data-preheader[^>]*>[\s\S]*?<\/div>/i, '')
    .replace(/<a\s[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi, (_all, href, label) => {
      const words = label.replace(/<[^>]+>/g, '').trim();
      const url = href.replace(/&amp;/g, '&');
      if (!words) return '';
      if (/^mailto:/i.test(url) || /^tel:/i.test(url) || words === url) return words;
      return `${words} (${url})`;
    })
    .replace(/<img[^>]*alt="([^"]*)"[^>]*>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|h1|h2|h3|tr|li|table)>/gi, '\n\n')
    .replace(/<\/td>/gi, '  ')
    .replace(/<[^>]+>/g, '');
  text = text.replace(/&[a-z#0-9]+;/gi, (entity) => (entity in ENTITIES ? ENTITIES[entity] : entity.startsWith('&#') ? String.fromCharCode(Number(entity.replace(/[&#;x]/g, ''))) : ' '));
  return text
    .split('\n')
    .map((line) => line.replace(/[ \t\u00a0]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

module.exports = { renderTemplate, renderSubject, htmlToText, escapeHtml, isSet };
