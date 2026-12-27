function formatUsd(amount) {
  const n = Number(amount);
  if (!Number.isFinite(n)) return '$0.00';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n);
}

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function firstName(fullName) {
  if (!fullName || typeof fullName !== 'string') return '';
  return fullName.trim().split(/\s+/)[0] || '';
}

function renderCheckoutPage() {
  const content = document.getElementById('checkoutContent');
  const empty = document.getElementById('checkoutEmpty');
  const showEmpty = () => {
    if (content) content.hidden = true;
    if (empty) empty.hidden = false;
    const next = document.getElementById('checkoutNext');
    if (next) next.hidden = true;
  };
  let payload = null;
  try {
    const raw = sessionStorage.getItem('cfCheckout');
    payload = raw ? JSON.parse(raw) : null;
  } catch (_) { /* ignore */ }

  if (!payload || !payload.invoiceUrl) {
    showEmpty();
    return;
  }

  const safeUrl = /^https:\/\/(invoice\.stripe\.com|pay\.stripe\.com)\//i.test(payload.invoiceUrl)
    ? payload.invoiceUrl
    : '';
  if (!safeUrl) {
    showEmpty();
    return;
  }

  const payBtn = document.getElementById('checkoutPayBtn');
  const invoiceLink = document.getElementById('checkoutInvoiceLink');
  if (payBtn) payBtn.href = safeUrl;
  if (invoiceLink) invoiceLink.href = safeUrl;

  const services = Array.isArray(payload.services) ? payload.services : [];
  const line = (name, price) => `<div><span>${escapeHtml(name)}</span><span>${formatUsd(price)}</span></div>`;
  const summary = document.getElementById('checkoutSummary');
  if (summary && services.length) {
    summary.hidden = false;
    summary.innerHTML =
      services.map((s) => {
        // Two of something shows as "× 2" with what both cost together, so the lines add up to the total
        const n = Number(s.quantity) || 1;
        const name = `${s.name || s.title || 'Service'}${n > 1 ? (s.isHourly ? ` (${n} hours)` : ` × ${n}`) : ''}`;
        return line(name, s.price != null ? Number(s.price) * n : s.lineTotal);
      }).join('') +
      (Number(payload.later) > 0 ? line('Second half, when it’s finished', -Number(payload.later)) : '') +
      line('Total due now', payload.total);
  }

  const r = payload.result || {};
  const isWhiteLabel = r.subscriptionModel === 'setup_then_monthly';
  const isRetainer = r.billingMode === 'subscription' && !isWhiteLabel;
  const facts = [
    ['Invoice number', payload.invoiceNumber],
    ['Pay by', payload.paymentDueDate],
    ['Next bill', isRetainer && r.nextBillingDate],
    ['You signed up for', isRetainer && r.commitmentTerm],
    ['Copy sent to', payload.customer && payload.customer.email],
    ['Heads up', payload.emailWarning],
  ];
  const meta = document.getElementById('checkoutMeta');
  if (meta) meta.innerHTML = facts.filter(([, v]) => v).map(([k, v]) => `<div><dt>${k}</dt><dd>${escapeHtml(v)}</dd></div>`).join('');

  const greeting = firstName(payload.customer && payload.customer.name ? payload.customer.name.trim() : '');
  const set = (name, words) => { const el = document.querySelector(`[${name}]`); if (el) el.textContent = words; };
  if (greeting) set('data-pay-title', `Thank you, ${greeting}!`);
  if (isWhiteLabel) set('data-pay-first-line', 'Your setup bill comes first. Then we start building.');
  if (isRetainer) set('data-pay-first-line', 'Your first month starts as soon as it goes through.');

  document.title = greeting
    ? `Thank you, ${greeting} | Cochran Films`
    : 'Your invoice | Cochran Films';
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderCheckoutPage);
} else {
  renderCheckoutPage();
}
