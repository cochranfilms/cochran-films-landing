const ROLES = ['Videographer', 'Editor', 'Photographer', 'Developer'];
const MIXER_END_MS = Date.parse('2026-10-23T03:59:59.999Z');
const STUDIO_EMAILS = new Set([
  'info@cochranfilms.com',
  'hello@creatorcollective.media',
]);

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function greetingName(fullName, explicitFirst) {
  const explicit = String(explicitFirst || '').trim();
  if (explicit) return explicit;
  const full = String(fullName || '').trim();
  if (!full) return 'there';
  return full.split(/\s+/)[0];
}

function mixerIsOpen(now) {
  const time = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Number.isFinite(time) && time <= MIXER_END_MS;
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHttpUrl(value) {
  try {
    const url = new URL(String(value || '').trim());
    if (url.protocol === 'http:' || url.protocol === 'https:') return url.href;
  } catch (_) {
    return '';
  }
  return '';
}

function rosterMessage(person) {
  return [
    'Crew roster request from the careers page.',
    person.city ? `City: ${person.city}` : '',
    person.role ? `Role: ${person.role}` : '',
    person.portfolio ? `Portfolio: ${person.portfolio}` : '',
    person.availability ? `Availability: ${person.availability}` : '',
  ].filter(Boolean).join('\n');
}

function detailRow(label, valueHtml) {
  return `<p style="margin:0 0 6px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:11px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#6b3e00;">${label}</p><p style="margin:0 0 16px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:16px;line-height:1.5;color:#14110e;">${valueHtml}</p>`;
}

function rosterDetailsHtml(person) {
  const portfolio = String(person.portfolio || '').trim();
  const href = safeHttpUrl(portfolio);
  const portfolioHtml = href
    ? `<a href="${escapeHtml(href)}" style="color:#14110e;font-weight:600;text-decoration:underline;word-break:break-all;">${escapeHtml(portfolio)}</a>`
    : escapeHtml(portfolio || 'Not provided');
  return [
    detailRow('Name', escapeHtml(person.name || '')),
    detailRow('Email', `<a href="mailto:${escapeHtml(person.email || '')}" style="color:#14110e;font-weight:600;text-decoration:underline;">${escapeHtml(person.email || '')}</a>`),
    detailRow('City', escapeHtml(person.city || 'Not provided')),
    detailRow('Role', escapeHtml(person.role || 'Not provided')),
    detailRow('Portfolio', portfolioHtml),
    detailRow('Availability', escapeHtml(person.availability || 'Not provided')),
    detailRow('Reference', escapeHtml(person.inquiryId || person.id || '')),
  ].join('');
}

function mixerBlockHtml(now) {
  if (!mixerIsOpen(now || new Date())) return '';
  return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 8px;border:1px solid #e6d9c8;"><tr><td style="padding:28px;"><p style="margin:0 0 8px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:12px;font-weight:600;letter-spacing:0.14em;text-transform:uppercase;color:#6b3e00;">If you are near Atlanta</p><h2 style="margin:0 0 12px;font-family:Georgia, 'Times New Roman', Times, serif;font-size:26px;line-height:1.2;font-weight:500;color:#14110e;">Free Creative Mixer and Power Shoot.</h2><p style="margin:0 0 12px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:16px;line-height:1.65;color:#241c16;">Thursday, October 22, 7:00 to 10:00 PM at Studio 82 in Morrow. The night is Christmas themed, so plan your look around that. Membership is not required.</p><p style="margin:0 0 18px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:16px;line-height:1.65;color:#241c16;">Photographers who are setting up equipment should arrive at 6:00 PM and bring their own gear. The studio provides the backdrops.</p><table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" bgcolor="#14110e" style="background-color:#14110e;"><a href="https://www.creatorcollective.media/social-circle" style="display:inline-block;padding:14px 22px;font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Helvetica, Arial, sans-serif;font-size:15px;font-weight:600;color:#fffaf4;text-decoration:none;">RSVP for October 22</a></td></tr></table></td></tr></table>`;
}

function fieldFromText(chunk, label) {
  const lines = String(chunk || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const inline = new RegExp(`^${label}\\s*:\\s*(.+)$`, 'i');
  for (let i = 0; i < lines.length; i += 1) {
    const match = lines[i].match(inline);
    if (match) return match[1].trim();
    if (lines[i].toLowerCase() === label.toLowerCase() && lines[i + 1]) return lines[i + 1].trim();
  }
  return '';
}

function emailsIn(text) {
  const found = String(text || '').match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  return found.map(normalizeEmail).filter((email) => email && !STUDIO_EMAILS.has(email));
}

function looseDate(value) {
  const time = Date.parse(String(value || '').trim());
  if (Number.isNaN(time)) return '';
  return new Date(time).toISOString();
}

function asIncoming(person) {
  const email = normalizeEmail(person.email);
  const inquiryId = String(person.inquiryId || person.id || '').trim();
  const submittedAt = person.submittedAt || person.createdAt || '';
  return {
    inquiryId,
    name: String(person.name || '').trim(),
    email,
    city: String(person.city || '').trim(),
    role: String(person.role || person.service || '').trim(),
    portfolio: String(person.portfolio || '').trim(),
    availability: String(person.availability || '').trim(),
    submittedAt: submittedAt ? (looseDate(submittedAt) || String(submittedAt)) : '',
  };
}

function guessName(chunk, email) {
  const labeled = fieldFromText(chunk, 'From') || fieldFromText(chunk, 'Name');
  if (labeled && !labeled.includes('@') && labeled.toLowerCase() !== 'email') return labeled;
  const lines = String(chunk || '').split('\n').map((line) => line.trim()).filter(Boolean);
  const emailIndex = lines.findIndex((line) => line.toLowerCase().includes(email));
  if (emailIndex > 0) {
    const previous = lines[emailIndex - 1];
    const labels = new Set(['from', 'email', 'role', 'city', 'portfolio', 'availability', 'crew roster']);
    if (previous && !previous.includes('@') && !labels.has(previous.toLowerCase()) && !previous.toLowerCase().startsWith('city:') && !previous.toLowerCase().startsWith('role:')) {
      return previous.replace(/^from\s+/i, '').trim();
    }
  }
  return '';
}

function personFromFields(fields) {
  const incoming = asIncoming(fields);
  if (!incoming.email || !incoming.email.includes('@') || !incoming.name) return null;
  if (incoming.role && !ROLES.includes(incoming.role) && !fields.allowAnyRole) return null;
  return incoming;
}

function parseRosterMessage(text) {
  return {
    city: fieldFromText(text, 'City'),
    role: fieldFromText(text, 'Role'),
    portfolio: fieldFromText(text, 'Portfolio'),
    availability: fieldFromText(text, 'Availability'),
  };
}

function parseHistoryRow(row, adminTemplateId) {
  if (!row || Number(row.result) !== 1) return null;
  let params = null;
  if (typeof row.template_params === 'string' && row.template_params.trim()) {
    try {
      params = JSON.parse(row.template_params);
    } catch (_) {
      return { unread: true };
    }
  } else if (row.template_params && typeof row.template_params === 'object') {
    params = row.template_params;
  }
  if (!params) return null;
  const details = String(params.project_details || params.message || '');
  const isAdminTemplate = Boolean(adminTemplateId) && row.template_id === adminTemplateId;
  const prefixed = details.startsWith('Crew roster request from the careers page.');
  const hasRosterFields = Boolean(params.roster_role || params.roster_city || params.roster_portfolio);
  if (!isAdminTemplate && !prefixed && !hasRosterFields) return null;
  const fromMessage = parseRosterMessage(details);
  const person = personFromFields({
    inquiryId: params.inquiry_id || '',
    name: params.customer_name || '',
    email: params.customer_email || '',
    city: params.roster_city || fromMessage.city,
    role: params.roster_role || fromMessage.role,
    portfolio: params.roster_portfolio || fromMessage.portfolio,
    availability: params.roster_availability || fromMessage.availability,
    submittedAt: row.created_at || '',
    allowAnyRole: isAdminTemplate || prefixed,
  });
  if (!person) return { unread: true };
  return { person };
}

function parsePaste(text) {
  const raw = String(text || '').replace(/\r/g, '').trim();
  if (!raw) return [];
  const pieces = raw.split(/\n(?=Crew roster request from the careers page\.)/);
  const chunks = pieces.length > 1 ? pieces : [raw];
  const people = [];
  chunks.forEach((chunk) => {
    const emails = emailsIn(chunk);
    if (!emails.length) return;
    const fromMessage = parseRosterMessage(chunk);
    emails.forEach((email) => {
      const person = personFromFields({
        inquiryId: (chunk.match(/CF-INQ-\d+/) || [''])[0],
        name: guessName(chunk, email),
        email,
        city: fromMessage.city,
        role: fromMessage.role,
        portfolio: fromMessage.portfolio,
        availability: fromMessage.availability,
        submittedAt: looseDate((chunk.match(/[A-Z][a-z]+ \d{1,2}, \d{4}(?:, \d{1,2}:\d{2} [AP]M)?/) || [''])[0]),
        allowAnyRole: chunk.includes('Crew roster request') || Boolean(chunk.match(/CF-INQ-\d+/)),
      });
      if (person) people.push(person);
    });
  });
  return people;
}

function timeOf(row) {
  return String(row.latestSubmittedAt || row.submittedAt || '');
}

function earlier(a, b) {
  if (!a) return b || '';
  if (!b) return a;
  return a < b ? a : b;
}

function later(a, b) {
  if (!a) return b || '';
  if (!b) return a;
  return a > b ? a : b;
}

function rosterRowFrom(person) {
  const incoming = asIncoming(person);
  const id = incoming.inquiryId || `CF-ROSTER-${incoming.email.replace(/[^a-z0-9]+/g, '-')}`;
  return {
    id,
    source: 'roster',
    name: incoming.name,
    email: incoming.email,
    phone: '',
    eventDate: '',
    service: incoming.role,
    message: rosterMessage(incoming),
    city: incoming.city,
    role: incoming.role,
    portfolio: incoming.portfolio,
    availability: incoming.availability,
    status: 'new',
    submittedAt: incoming.submittedAt,
    firstSubmittedAt: incoming.submittedAt,
    latestSubmittedAt: incoming.submittedAt,
    applicationIds: [id],
    submissionCount: 1,
  };
}

function mergeRosterRecords(items, incoming) {
  const stats = { added: 0, updated: 0, unchanged: 0 };
  const list = Array.isArray(items) ? items.slice() : [];
  const indexByEmail = new Map();
  list.forEach((row, index) => {
    if (row && row.source === 'roster' && row.email) indexByEmail.set(normalizeEmail(row.email), index);
  });
  incoming.forEach((raw) => {
    const person = asIncoming(raw);
    if (!person.email || !person.name) return;
    const index = indexByEmail.get(person.email);
    if (index == null) {
      const row = rosterRowFrom(person);
      list.push(row);
      indexByEmail.set(person.email, list.length - 1);
      stats.added += 1;
      return;
    }
    const existing = list[index];
    const seen = new Set(
      (Array.isArray(existing.applicationIds) && existing.applicationIds.length
        ? existing.applicationIds
        : [existing.id]
      ).filter(Boolean),
    );
    const incomingId = person.inquiryId;
    const already = incomingId && seen.has(incomingId);
    const existingLatest = existing.latestSubmittedAt || existing.submittedAt || '';
    const incomingNewer = Boolean(person.submittedAt) && (!existingLatest || person.submittedAt > existingLatest);
    const missing = (!existing.city && person.city)
      || (!existing.role && person.role)
      || (!existing.portfolio && person.portfolio)
      || (!existing.availability && person.availability);
    if (already && !incomingNewer && !missing) {
      stats.unchanged += 1;
      return;
    }
    if (incomingId) seen.add(incomingId);
    const applicationIds = [...seen];
    const takeNew = incomingNewer || !existingLatest;
    const next = {
      ...existing,
      source: 'roster',
      name: takeNew && person.name ? person.name : (existing.name || person.name),
      city: takeNew && person.city ? person.city : (existing.city || person.city),
      role: takeNew && person.role ? person.role : (existing.role || person.role),
      service: takeNew && person.role ? person.role : (existing.service || person.role || existing.role),
      portfolio: takeNew && person.portfolio ? person.portfolio : (existing.portfolio || person.portfolio),
      availability: takeNew && person.availability ? person.availability : (existing.availability || person.availability),
      email: person.email,
      firstSubmittedAt: earlier(existing.firstSubmittedAt || existing.submittedAt, person.submittedAt),
      latestSubmittedAt: later(existingLatest, person.submittedAt),
      applicationIds,
      submissionCount: Math.max(applicationIds.length, 1),
    };
    next.submittedAt = next.firstSubmittedAt || next.submittedAt;
    next.message = rosterMessage(next);
    list[index] = next;
    stats.updated += 1;
  });
  return { items: list, ...stats };
}

function trimItems(items, max) {
  const limit = max || 500;
  const sorted = (Array.isArray(items) ? items : []).slice().sort((a, b) => timeOf(b).localeCompare(timeOf(a)));
  if (sorted.length <= limit) return sorted;
  const roster = sorted.filter((row) => row && row.source === 'roster');
  const other = sorted.filter((row) => !row || row.source !== 'roster');
  const keptRoster = roster.slice(0, limit);
  const room = limit - keptRoster.length;
  const keptOther = room > 0 ? other.slice(0, room) : [];
  const keep = new Set(keptRoster.concat(keptOther));
  return sorted.filter((row) => keep.has(row));
}

module.exports = {
  ROLES,
  normalizeEmail,
  greetingName,
  mixerIsOpen,
  mixerBlockHtml,
  rosterDetailsHtml,
  safeHttpUrl,
  parseHistoryRow,
  parsePaste,
  mergeRosterRecords,
  trimItems,
  rosterMessage,
};
