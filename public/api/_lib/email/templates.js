/**
 * Every email the site sends. Each one is pushed to Resend (Templates) by the admin dashboard,
 * and sent from code with the values below filled in (see send.js).
 *
 * group:  contact (inquiries and the roster), money (invoices, receipts, payment notices),
 *         journal (the essay letter). Journal mail is the only kind a bounce or spam report
 *         takes someone off; money mail always goes out.
 * audience: client (the person who filled in a form or paid) or studio (our own inbox).
 */
const L = require('./layout');

const { SITE, PHONE, STUDIO_EMAIL } = L;
const studioFooter = 'Sent to the studio by cochranfilms.com.';

const NEXT_STEPS = [
  ['We review your project', 'Your goals and timeline go straight to our production team.'],
  ['A producer replies personally', 'Expect a response within 24 hours with ideas and availability.'],
  ['We plan your project', 'A short call to lock in scope, dates, and next steps.'],
];

const T = {};

/* ------------------------------------------------------------------ Contact */

T['contact-studio'] = {
  name: 'Contact · New inquiry (studio)',
  group: 'contact',
  audience: 'studio',
  fromName: 'Cochran Films Website',
  subject: 'New inquiry · {{service_interest}} · {{customer_name}}',
  html: L.emailDocument({
    flare: 'contact-studio',
    title: 'New project inquiry',
    preheaderText: '{{customer_name}} sent a {{service_interest}} inquiry through cochranfilms.com.',
    label: 'New inquiry',
    footerNote: studioFooter,
    body: [
      L.kicker('Website inquiry'),
      L.heading('{{customer_name}} reached out'),
      L.paragraph('A new message came in through the cochranfilms.com contact form. Reply straight to this email to answer {{customer_first_name}}.'),
      L.details([
        ['Name', '{{customer_name}}'],
        ['Email', L.link('{{customer_email}}', 'mailto:{{customer_email}}')],
        ['Service', '{{service_interest}}'],
        ['Received', '{{submitted_date}}'],
        ['Reference', L.mono('{{inquiry_id}}')],
      ]),
      L.sectionTitle('Their message'),
      L.messageBlock('project_details_html'),
      L.button('Reply to {{customer_first_name}}', '{{cta_url}}'),
      L.smallNote('Aim to reply within 24 hours. That is the promise on the site.'),
    ].join('\n'),
  }),
};

T['contact-confirmation'] = {
  name: 'Contact · Confirmation (client)',
  group: 'contact',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'We received your message, {{customer_first_name}}',
  html: L.emailDocument({
    flare: 'contact-confirmation',
    title: 'We received your message',
    preheaderText: 'Thank you for reaching out. A producer will reply within 24 hours.',
    label: 'Message received',
    footerNote: 'You are receiving this because you contacted Cochran Films through our website.',
    body: [
      L.kicker('Message received'),
      L.heading('Thank you, {{customer_first_name}}.'),
      L.paragraph('Your message is with our production team. Here is a copy for your records, and what happens next.'),
      L.details([
        ['Service', '{{service_interest}}'],
        ['Sent', '{{submitted_date}}'],
        ['Reference', L.mono('{{inquiry_id}}')],
      ]),
      L.sectionTitle('What happens next'),
      L.steps(NEXT_STEPS),
      L.sectionTitle('Your message'),
      L.messageBlock('project_details_html'),
      L.button('See our work', `${SITE}/portfolio`),
      L.smallNote(`Need us sooner? Call <span style="color:#1d1d1f;font-weight:700;white-space:nowrap;">${PHONE}</span> or simply reply to this email.`),
    ].join('\n'),
  }),
};

T['journal-new-subscriber'] = {
  name: 'Journal · New subscriber (studio)',
  group: 'contact',
  audience: 'studio',
  fromName: 'Cochran Films Website',
  subject: 'New journal subscriber · {{customer_email}}',
  html: L.emailDocument({
    flare: 'journal-new-subscriber',
    title: 'New journal subscriber',
    preheaderText: '{{customer_email}} joined the Cochran Films journal list.',
    label: 'Journal',
    footerNote: studioFooter,
    body: [
      L.kicker('The journal'),
      L.heading('A new reader joined the list'),
      L.paragraph('Someone signed up for the Cochran Films journal from the blog. They will get the latest letter now and every new essay after it.'),
      L.details([
        ['Email', L.link('{{customer_email}}', 'mailto:{{customer_email}}')],
        ['Joined', '{{submitted_date}}'],
      ]),
      L.smallNote('This is a list signup, not a project inquiry.'),
    ].join('\n'),
  }),
};

/* ------------------------------------------------------------------ Roster */

T['roster-studio'] = {
  name: 'Roster · New request (studio)',
  group: 'contact',
  audience: 'studio',
  fromName: 'Cochran Films Website',
  subject: 'Crew roster request · {{roster_role}} · {{customer_name}}',
  html: L.emailDocument({
    flare: 'roster-studio',
    title: 'Crew roster request',
    preheaderText: '{{customer_name}} ({{roster_role}}, {{roster_city}}) asked to join the freelance roster.',
    label: 'Crew roster',
    footerNote: studioFooter,
    body: [
      L.kicker('Careers page'),
      L.heading('{{customer_name}} wants to join the roster'),
      L.paragraph('A creator asked to join the Cochran Films freelance roster from the careers page.'),
      L.details([
        ['Name', '{{customer_name}}'],
        ['Email', L.link('{{customer_email}}', 'mailto:{{customer_email}}')],
        ['Role', '{{roster_role}}'],
        ['City', '{{roster_city}}'],
        ['Portfolio', '{{{roster_portfolio_html}}}'],
        ['Availability', '{{roster_availability}}'],
        ['Received', '{{submitted_date}}'],
        ['Reference', L.mono('{{inquiry_id}}')],
      ]),
      L.button('Reply to {{customer_first_name}}', '{{cta_url}}'),
    ].join('\n'),
  }),
};

T['roster-confirmation'] = {
  name: 'Roster · Confirmation (creator)',
  group: 'contact',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'You are on the Cochran Films roster',
  html: L.emailDocument({
    flare: 'roster-confirmation',
    title: 'You are on the roster',
    preheaderText: 'You are on the Cochran Films roster. Here is how jobs reach you.',
    label: 'Crew roster',
    footerNote: 'You are receiving this because you joined the Cochran Films roster on our careers page.',
    body: [
      L.kicker('Crew roster'),
      L.heading('You are on the roster, {{customer_first_name}}.'),
      L.paragraph('Thanks for being part of the Cochran Films freelance roster. When we have a shoot, an edit, or event coverage to staff, we post it on the Creator Collective job board. A free account there puts you in position for that work.'),
      L.button('Create your free account', 'https://www.creatorcollective.media/signup?utm_source=cochranfilms&utm_medium=email&utm_campaign=roster-client'),
      L.smallNote('Free to join. No card required.', '0 0 32px'),
      L.sectionTitle('What you sent'),
      L.details([
        ['Role', '{{roster_role}}'],
        ['City', '{{roster_city}}'],
        ['Portfolio', '{{{roster_portfolio_html}}}'],
        ['Availability', '{{roster_availability}}'],
        ['Reference', L.mono('{{inquiry_id}}')],
      ]),
      L.promoCard({
        eyebrow: 'Crews',
        title: 'Join a crew. Get booked on a regular basis.',
        text: 'A crew is a standing team, not a one-off gig. On the free account you can apply to openings and accept invites from studios, agencies, and other creators.',
        linkLabel: 'See crew openings',
        href: 'https://www.creatorcollective.media/opportunities?tab=crews&utm_source=cochranfilms&utm_medium=email&utm_campaign=roster-crew',
      }),
      L.promoCard({
        eyebrow: 'After the shoot',
        title: 'One link for the files, the feedback, and the payment.',
        text: 'CC-Transfer is how a finished job leaves your hands. It is included with the free account, with 25 GB of delivery.',
        linkLabel: 'See CC-Transfer',
        href: 'https://www.creatorcollective.media/cc-transfer?utm_source=cochranfilms&utm_medium=email&utm_campaign=roster-transfer',
      }),
      L.paragraph(`Questions about the roster? Reply to this email or write <a href="mailto:${STUDIO_EMAIL}" style="color:#1d1d1f;text-decoration:underline;">${STUDIO_EMAIL}</a>.`, { size: 14, margin: '12px 0 20px' }),
    ].join('\n'),
  }),
};

/* ------------------------------------------------------------------ Money: client */

const invoiceDetails = L.details([
  ['Invoice', L.mono('{{invoice_number}}'), 'invoice_number'],
  ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
  ['Project date', '{{project_date}}', 'project_date'],
  ['Billed to', '{{customer_name}}'],
  ['Email', '{{customer_email}}', 'customer_email'],
]);

T['package-invoice'] = {
  name: 'Money · Invoice ready (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'Your Cochran Films invoice {{invoice_number}} · {{total_amount}}',
  html: L.emailDocument({
    flare: 'package-invoice',
    title: 'Your invoice is ready',
    preheaderText: 'Your invoice for {{total_amount}} is ready. Pay securely online.',
    label: 'Invoice',
    footerNote: 'You are receiving this because you requested a service package from Cochran Films.',
    body: [
      L.kicker('Project package'),
      L.heading('{{email_heading}}'),
      L.paragraph('Hi {{customer_name}},', { margin: '0 0 12px' }),
      L.paragraph('{{email_intro}}'),
      L.amountPanel({ label: 'Amount due', amount: '{{total_amount}}', sub: '{{#payment_due_date}}Due {{payment_due_date}}{{/payment_due_date}}' }),
      L.button('{{cta_label}}', '{{invoice_url}}'),
      L.smallNote('Secure checkout powered by Stripe.', '0 0 32px'),
      L.servicesTable(),
      invoiceDetails,
      L.smallNote('Questions about your package? Reply to this email and it comes straight to our team.'),
    ].join('\n'),
  }),
};

T['subscription-invoice'] = {
  name: 'Money · Plan invoice (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: '{{email_heading}} · {{subscription_name}}',
  html: L.emailDocument({
    flare: 'subscription-invoice',
    title: 'Your plan invoice',
    preheaderText: '{{subscription_name}}: your invoice for {{total_amount}} is ready.',
    label: 'Monthly plan',
    footerNote: 'You are receiving this because you have a monthly plan with Cochran Films.',
    body: [
      L.kicker('{{subscription_name}}'),
      L.heading('{{email_heading}}'),
      L.paragraph('Hi {{customer_name}},', { margin: '0 0 12px' }),
      L.paragraph('{{email_intro}}'),
      L.amountPanel({ label: 'Invoice total', amount: '{{total_amount}}', sub: '{{#payment_due_date}}Due {{payment_due_date}}{{/payment_due_date}}' }),
      L.button('{{cta_label}}', '{{invoice_url}}'),
      L.smallNote('Secure checkout powered by Stripe.', '0 0 32px'),
      L.details([
        ['Plan', '{{subscription_name}}', 'subscription_name'],
        ['Commitment', '{{commitment_term}}', 'commitment_term'],
        ['Next billing date', '{{next_billing_date}}', 'next_billing_date'],
        ['Invoice', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Billed to', '{{customer_name}}'],
      ]),
      '{{#billing_note}}' + L.smallNote('{{billing_note}}') + '{{/billing_note}}',
      L.servicesTable({ totalLabel: 'This invoice' }),
      L.smallNote('Questions about your plan? Reply to this email and it comes straight to our team.'),
    ].join('\n'),
  }),
};

T['payment-receipt'] = {
  name: 'Money · Payment received (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'Payment received · {{total_amount}} · Cochran Films',
  html: L.emailDocument({
    flare: 'payment-receipt',
    title: 'Payment confirmed',
    preheaderText: 'We received your payment of {{total_amount}}. Thank you.',
    label: 'Receipt',
    footerNote: 'You are receiving this receipt because you paid a Cochran Films invoice.',
    body: [
      L.kicker('Payment confirmed', L.COLORS.green),
      L.heading('Thank you, {{customer_name}}.'),
      L.paragraph('We received your payment. Keep this email as your receipt. Our team will be in touch about next steps for your project.'),
      L.amountPanel({ label: 'Paid', amount: '{{total_amount}}', sub: '{{#payment_date}}{{payment_date}}{{/payment_date}}', tone: 'green' }),
      L.details([
        ['Invoice', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
        ['Paid on', '{{payment_date}}', 'payment_date'],
      ]),
      L.servicesTable({ totalLabel: 'Paid' }),
      '{{#invoice_url}}' + L.button('View receipt', '{{invoice_url}}', { dark: false }) + '{{/invoice_url}}',
      L.smallNote('Questions? Reply to this email and it comes straight to our team.'),
    ].join('\n'),
  }),
};

T['payment-failed'] = {
  name: 'Money · Payment failed (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'Action needed: your payment for invoice {{invoice_number}} did not go through',
  html: L.emailDocument({
    flare: 'payment-failed',
    title: 'Payment could not be processed',
    preheaderText: 'Your payment of {{total_amount}} did not go through. You can retry in a minute.',
    label: 'Payment issue',
    footerNote: 'You are receiving this because a payment on your Cochran Films invoice did not go through.',
    body: [
      L.kicker('Action needed', L.COLORS.red),
      L.heading('Your payment did not go through'),
      L.paragraph('Hi {{customer_name}}, we could not process your payment for invoice {{invoice_number}}. Nothing about your project has changed. Use the button below to try again with the same card or a different payment method.'),
      L.amountPanel({ label: 'Amount due', amount: '{{total_amount}}', sub: '{{#due_date}}Due {{due_date}}{{/due_date}}', tone: 'red' }),
      L.button('{{cta_label}}', '{{invoice_url}}'),
      L.smallNote('Secure checkout powered by Stripe. Common causes: an expired card, a bank security check, or insufficient funds.', '0 0 28px'),
      invoiceDetails,
      L.smallNote('Need help? Reply to this email and we will sort it out with you.'),
    ].join('\n'),
  }),
};

T['invoice-overdue'] = {
  name: 'Money · Invoice overdue (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'Reminder: invoice {{invoice_number}} is past due',
  html: L.emailDocument({
    flare: 'invoice-overdue',
    title: 'Your invoice is past due',
    preheaderText: 'A friendly reminder: invoice {{invoice_number}} for {{total_amount}} is past due.',
    label: 'Reminder',
    footerNote: 'You are receiving this reminder because a Cochran Films invoice is past due.',
    body: [
      L.kicker('Friendly reminder', L.COLORS.red),
      L.heading('Your invoice is past due'),
      L.paragraph('Hi {{customer_name}}, this is a friendly reminder that invoice {{invoice_number}} is past due. If you have already paid, thank you, and please ignore this note.'),
      L.amountPanel({ label: 'Past due', amount: '{{total_amount}}', sub: '{{#due_date}}Was due {{due_date}}{{/due_date}}', tone: 'red' }),
      L.button('{{cta_label}}', '{{invoice_url}}'),
      L.smallNote('Secure checkout powered by Stripe.', '0 0 28px'),
      invoiceDetails,
      L.smallNote('Something wrong with this invoice? Reply to this email and we will help.'),
    ].join('\n'),
  }),
};

/* ------------------------------------------------------------------ Money: brands and characters */

const TERMS = L.link('our terms', `${SITE}/terms#yours`);
const brandFooter = 'You are receiving this because you ordered a brand or a character from Cochran Films.';

T['brand-invoice'] = {
  name: 'Brand · Order ready (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'Your brand order is ready · {{total_amount}}',
  html: L.emailDocument({
    flare: 'brand-invoice',
    title: 'Your brand order is ready',
    preheaderText: 'Your invoice for {{total_amount}} is ready. We start as soon as it’s paid.',
    label: 'Your order',
    footerNote: brandFooter,
    body: [
      L.kicker('Branding and characters'),
      L.heading('Let’s make something people remember.'),
      L.paragraph('Hi {{customer_name}}, thanks for picking us to build it. Your order and your invoice are below. We start as soon as it’s paid.'),
      L.amountPanel({ label: '{{#second_half}}First half, due now{{/second_half}}{{^second_half}}Due now{{/second_half}}', amount: '{{total_amount}}', sub: '{{#payment_due_date}}Pay by {{payment_due_date}}.{{/payment_due_date}}{{#second_half}} The second half, {{second_half}}, comes when everything is finished.{{/second_half}}' }),
      L.button('See my invoice', '{{invoice_url}}'),
      L.smallNote('You pay on a safe page from Stripe.', '0 0 32px'),
      L.servicesTable({ totalLabel: 'Due now' }),
      L.sectionTitle('What happens next'),
      L.steps([
        ['We talk', 'We reach out to set up one good conversation about what you do and who you do it for.'],
        ['We draw', 'You see it on paper before anything gets built. You say what you love and what you don’t.'],
        ['We build', 'We make it, we show you, and you say yes before anybody else sees it.'],
        ['It’s yours', `Once it’s paid in full, everything we made belongs to you. It’s in ${TERMS}.`],
      ]),
      L.details([
        ['Order', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Whole order', '{{order_total}}', 'order_total'],
        ['Billed to', '{{customer_name}}'],
      ]),
      L.smallNote('Got a question first? Reply to this email and a person will answer.'),
    ].join('\n'),
  }),
};

T['brand-started'] = {
  name: 'Brand · Work is starting (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'We’re starting · {{total_amount}} received',
  html: L.emailDocument({
    flare: 'brand-started',
    title: 'We’re starting',
    preheaderText: 'Your payment is in, so we’re getting to work.',
    label: 'We’re starting',
    footerNote: brandFooter,
    body: [
      L.kicker('Paid', L.COLORS.green),
      L.heading('Thank you, {{customer_name}}. We’re on it.'),
      L.paragraph('Your payment is in, so we’re getting to work. Keep this email. It’s your receipt.'),
      L.amountPanel({ label: 'Paid', amount: '{{total_amount}}', sub: '{{#payment_date}}{{payment_date}}{{/payment_date}}', tone: 'green' }),
      L.sectionTitle('What happens now'),
      L.steps([
        ['We reach out to you', 'Somebody from the studio sets up our first conversation.'],
        ['You send us what you have', 'Reply to this email with your logo, your colors, and anything you love or can’t stand. Don’t have any of that? That’s fine too.'],
        ['You see it on paper', 'Nothing gets built until you like it.'],
      ]),
      '{{#second_half}}' + L.paragraph('The second half, {{second_half}}, comes when everything is finished. There’s nothing to do until then.') + '{{/second_half}}',
      '{{^second_half}}' + L.paragraph('You’ve paid for all of it, so it’s yours the moment it’s finished.') + '{{/second_half}}',
      L.servicesTable({ totalLabel: 'Paid' }),
      L.details([
        ['Order', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
        ['Paid on', '{{payment_date}}', 'payment_date'],
      ]),
      '{{#invoice_url}}' + L.button('See my receipt', '{{invoice_url}}', { dark: false }) + '{{/invoice_url}}',
      L.smallNote('Questions? Reply to this email and a person will answer.'),
    ].join('\n'),
  }),
};

T['brand-second-half'] = {
  name: 'Brand · Second half due (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'It’s finished · your last invoice is {{total_amount}}',
  html: L.emailDocument({
    flare: 'brand-second-half',
    title: 'It’s finished',
    preheaderText: 'Everything you ordered is done. This is the second and last half.',
    label: 'It’s finished',
    footerNote: brandFooter,
    body: [
      L.kicker('The last part'),
      L.heading('It’s finished. Come and get it.'),
      L.paragraph('Hi {{customer_name}}, everything you ordered is done. This is the second and last half. Once it’s paid, all of it is yours.'),
      L.amountPanel({ label: 'Second half', amount: '{{total_amount}}', sub: '{{#payment_due_date}}Pay by {{payment_due_date}}{{/payment_due_date}}' }),
      L.button('See my invoice', '{{invoice_url}}'),
      L.smallNote('You pay on a safe page from Stripe.', '0 0 32px'),
      L.details([
        ['Order', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
        ['Billed to', '{{customer_name}}'],
      ]),
      L.smallNote('Is something not right yet? Reply to this email before you pay and we’ll fix it.'),
    ].join('\n'),
  }),
};

T['brand-yours'] = {
  name: 'Brand · Paid in full (client)',
  group: 'money',
  audience: 'client',
  fromName: 'Cochran Films',
  subject: 'It’s all yours, {{customer_name}}',
  html: L.emailDocument({
    flare: 'brand-yours',
    title: 'It’s all yours',
    preheaderText: 'That was the last payment. Everything we made for you belongs to you now.',
    label: 'It’s yours',
    footerNote: brandFooter,
    body: [
      L.kicker('Paid in full', L.COLORS.green),
      L.heading('It’s all yours, {{customer_name}}.'),
      L.paragraph(`That was the last payment. Everything we made for you belongs to you now. It’s written down in ${TERMS}, and this email is your receipt.`),
      L.amountPanel({ label: 'Last payment', amount: '{{total_amount}}', sub: '{{#payment_date}}{{payment_date}}{{/payment_date}}', tone: 'green' }),
      L.sectionTitle('What that means'),
      L.steps([
        ['Use it anywhere', 'Your website, your shirts, your truck. You never have to ask us first.'],
        ['Keep your files safe', 'We’ll send you everything we made. Save a copy somewhere you trust.'],
        ['Come back any time', 'New moves, new outfits, new films, or one more tool to plug into.'],
      ]),
      L.button('See what you can add', `${SITE}/branding#packages`, { dark: false }),
      L.details([
        ['Order', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
        ['Paid on', '{{payment_date}}', 'payment_date'],
      ], { margin: '20px 0 28px' }),
      '{{#invoice_url}}' + L.smallNote(`Need the receipt from Stripe? ${L.link('Open it here', '{{invoice_url}}')}.`) + '{{/invoice_url}}',
      L.smallNote('Questions? Reply to this email and a person will answer.'),
    ].join('\n'),
  }),
};

/* ------------------------------------------------------------------ Money: studio */

T['package-studio'] = {
  name: 'Money · New package (studio)',
  group: 'money',
  audience: 'studio',
  fromName: 'Cochran Films Website',
  subject: '{{email_heading}} · {{customer_name}} · {{total_amount}}',
  html: L.emailDocument({
    flare: 'package-studio',
    title: 'New service package',
    preheaderText: '{{email_intro}}',
    label: 'New checkout',
    footerNote: studioFooter,
    body: [
      L.kicker('Package builder'),
      L.heading('{{email_heading}}'),
      L.paragraph('{{email_intro}}'),
      L.amountPanel({ label: 'Invoice total', amount: '{{total_amount}}', sub: '{{cta_subtext}}' }),
      L.details([
        ['Client', '{{customer_name}}'],
        ['Email', L.link('{{customer_email}}', 'mailto:{{customer_email}}')],
        ['Phone', '{{customer_phone}}', 'customer_phone'],
        ['Plan', '{{subscription_name}}', 'subscription_name'],
        ['Commitment', '{{commitment_term}}', 'commitment_term'],
        ['Next billing date', '{{next_billing_date}}', 'next_billing_date'],
        ['Invoice', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Stripe invoice', L.mono('{{stripe_invoice_number}}'), 'stripe_invoice_number'],
        ['Project date', '{{project_date}}', 'project_date'],
      ]),
      '{{#billing_note}}' + L.smallNote('{{billing_note}}') + '{{/billing_note}}',
      L.servicesTable(),
      L.button('{{cta_label}}', '{{cta_url}}'),
      '{{#invoice_url}}' + L.smallNote(`Client payment link: ${L.link('open the invoice', '{{invoice_url}}')}. {{dashboard_hint}}`) + '{{/invoice_url}}',
    ].join('\n'),
  }),
};

T['payment-studio'] = {
  name: 'Money · Payment received (studio)',
  group: 'money',
  audience: 'studio',
  fromName: 'Cochran Films Website',
  subject: 'Paid · {{total_amount}} · {{customer_name}}',
  html: L.emailDocument({
    flare: 'payment-studio',
    title: 'Payment received',
    preheaderText: '{{email_intro}}',
    label: 'Payment',
    footerNote: studioFooter,
    body: [
      L.kicker('Payment received', L.COLORS.green),
      L.heading('{{customer_name}} paid {{total_amount}}'),
      L.paragraph('{{email_intro}}'),
      L.amountPanel({ label: 'Paid', amount: '{{total_amount}}', sub: '{{cta_subtext}}', tone: 'green' }),
      L.details([
        ['Client', '{{customer_name}}'],
        ['Email', L.link('{{customer_email}}', 'mailto:{{customer_email}}'), 'customer_email'],
        ['Phone', '{{customer_phone}}', 'customer_phone'],
        ['Invoice', L.mono('{{invoice_number}}'), 'invoice_number'],
        ['Paid on', '{{payment_date}}', 'payment_date'],
      ]),
      L.servicesTable({ totalLabel: 'Paid' }),
      L.button('{{cta_label}}', '{{cta_url}}'),
    ].join('\n'),
  }),
};

/* ------------------------------------------------------------------ Journal */

function journalPost(n, { lead }) {
  const titleSize = lead ? 24 : 20;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 ${lead ? 36 : 28}px;">
    <tr><td style="padding:0 0 18px;">
      <a href="{{post_${n}_url}}" style="text-decoration:none;"><img class="cf-img" src="{{post_${n}_image}}" width="520" alt="{{post_${n}_alt}}" style="display:block;width:100%;max-width:520px;height:auto;border-radius:12px;background-color:#e5e5ea;"></a>
    </td></tr>
    <tr><td>
      <p style="margin:0 0 8px;font-family:${L.FONT};font-size:12px;line-height:16px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:#8a5a00;">${lead ? 'Latest' : 'Also on the desk'} · {{post_${n}_category}}</p>
      <p style="margin:0 0 10px;font-family:${L.FONT};font-size:${titleSize}px;line-height:${titleSize + 6}px;font-weight:800;letter-spacing:-0.3px;"><a href="{{post_${n}_url}}" style="color:#1d1d1f;text-decoration:none;">{{post_${n}_title}}</a></p>
      <p style="margin:0 0 14px;font-family:${L.FONT};font-size:15px;line-height:24px;color:#3a3a3c;">{{post_${n}_excerpt}}</p>
      <a href="{{post_${n}_url}}" style="font-family:${L.FONT};font-size:14px;line-height:20px;font-weight:700;color:#1d1d1f;text-decoration:underline;">${lead ? 'Read the essay' : 'Read this one too'} &rarr;</a>
      <span style="font-family:${L.FONT};font-size:13px;line-height:20px;color:#6e6e73;">&nbsp;&nbsp;·&nbsp;&nbsp;{{post_${n}_read}} min read</span>
    </td></tr>
  </table>`;
}

T['journal-issue'] = {
  name: 'Journal · New essay letter',
  group: 'journal',
  audience: 'client',
  fromName: 'Cochran Films Journal',
  subject: '{{post_1_title}}',
  html: L.emailDocument({
    flare: 'journal-issue',
    title: 'The Cochran Films journal',
    preheaderText: '{{post_1_title}}, and one essay from the week before. The Cochran Films journal.',
    label: 'The journal',
    footerNote: 'You joined the Cochran Films journal list on our blog. <a href="{{unsubscribe_url}}" style="color:#6e6e73;text-decoration:underline;">Unsubscribe</a> anytime, or reply to this letter. Studio field notes, not tax, legal, or financial advice.',
    footerLinks: `<a href="${SITE}/blog/" style="color:#6e6e73;text-decoration:underline;">The journal</a> &nbsp;·&nbsp; <a href="${SITE}/privacy-policy" style="color:#6e6e73;text-decoration:underline;">Privacy</a> &nbsp;·&nbsp; <a href="{{unsubscribe_url}}" style="color:#6e6e73;text-decoration:underline;">Unsubscribe</a>`,
    body: [
      L.kicker('The journal · {{issue_date}}'),
      L.heading('Two essays. Then back to the work.'),
      L.paragraph('Field notes from the studio on running a creative business that lasts.', { margin: '0 0 30px' }),
      journalPost(1, { lead: true }),
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid #e5e5ea;padding:0 0 28px;font-size:0;line-height:0;">&nbsp;</td></tr></table>`,
      journalPost(2, { lead: false }),
      L.promoCard({
        eyebrow: 'CC-Transfer',
        title: 'One link for the files.',
        text: 'CC-Transfer is Creator Collective\'s file delivery. A free account includes 25 GB. Galleries, review on the file, and an invoice that unlocks the download open on CC-Pro.',
        linkLabel: 'See CC-Transfer',
        href: 'https://www.creatorcollective.media/cc-transfer?utm_source=journal&utm_medium=email&utm_campaign=issue',
      }),
      L.promoCard({
        eyebrow: 'Creator Collective',
        title: 'The business around the work.',
        text: 'Creator Collective is free to join. No card. Jobs, courses, a website, the community, and 25 GB of CC-Transfer are included.',
        linkLabel: 'Visit Creator Collective',
        href: 'https://www.creatorcollective.media/?utm_source=journal&utm_medium=email&utm_campaign=issue',
      }),
      '<div style="height:12px;line-height:12px;font-size:0;">&nbsp;</div>',
    ].join('\n'),
  }),
};

T['journal-unsubscribed'] = {
  name: 'Journal · Unsubscribed',
  group: 'contact',
  audience: 'client',
  fromName: 'Cochran Films Journal',
  subject: 'You are off the Cochran Films journal list',
  html: L.emailDocument({
    flare: 'journal-unsubscribed',
    title: 'You are off the list',
    preheaderText: '{{subscriber_email}} will not receive another Cochran Films journal letter.',
    label: 'The journal',
    footerNote: 'This is the only note you will get about leaving the list.',
    body: [
      L.kicker('The journal'),
      L.heading('You are off the list.'),
      L.paragraph('No further essays will be sent to this address. The essays stay on the site whenever you want them.'),
      L.details([
        ['Removed', '{{subscriber_email}}'],
        ['Date', '{{unsubscribed_date}}'],
      ]),
      L.button('Read the journal', '{{journal_url}}', { dark: false }),
      L.smallNote(`Changed your mind? Join again from the bottom of any journal page. If this was a mistake, write <a href="mailto:${STUDIO_EMAIL}" style="color:#1d1d1f;text-decoration:underline;">${STUDIO_EMAIL}</a>.`),
    ].join('\n'),
  }),
};

/** Sample values for previews and for the copies stored in Resend. */
const SAMPLE = {
  customer_name: 'Jordan Ellis',
  customer_first_name: 'Jordan',
  customer_email: 'jordan@brightlinestudio.com',
  customer_phone: '(404) 555-0142',
  service_interest: 'Video Production',
  submitted_date: 'December 19, 2026 at 1:05 PM',
  inquiry_id: 'CF-INQ-1797661234567',
  project_details_html: 'We are launching a new product line in March and need a 60-second launch film plus cut-downs for social.<br /><br />Budget is flexible for the right team.',
  cta_url: 'mailto:jordan@brightlinestudio.com',
  cta_label: 'View invoice & pay',
  cta_subtext: 'Invoice created · payment pending',
  roster_role: 'Editor',
  roster_city: 'Atlanta, GA',
  roster_portfolio_html: '<a href="https://jordanellis.com" style="color:#1d1d1f;text-decoration:underline;">jordanellis.com</a>',
  roster_availability: 'Weekends and evenings',
  email_heading: 'Your Project Package Is Ready',
  email_intro: 'Thank you for choosing Cochran Films. Your custom service package is summarized below.',
  total_amount: '$2,450.00',
  order_total: '$4,900.00',
  second_half: '$2,450.00',
  payment_due_date: 'January 18, 2027',
  due_date: 'January 18, 2027',
  payment_date: 'December 20, 2026',
  invoice_number: 'CF-1797661234567',
  stripe_invoice_number: 'A1B2C3D4-0001',
  invoice_url: 'https://invoice.stripe.com/i/example',
  project_date: 'March 14, 2027',
  services_html: '',
  subscription_name: 'Cinematic Spotlight Retainer',
  commitment_term: '6 months',
  next_billing_date: 'January 20, 2027',
  billing_note: 'Billed on the same date each month through your commitment term.',
  dashboard_hint: 'View it in Stripe under Invoices.',
  issue_date: 'December 17, 2026',
  post_1_title: 'The invoice is the close',
  post_1_category: 'Business',
  post_1_excerpt: 'Most creatives treat the invoice as paperwork. It is the last thing a client reads before they decide whether to hire you again.',
  post_1_url: `${SITE}/blog/posts/the-invoice-is-the-close.html`,
  post_1_image: `${SITE}/blog/assets/img/covers/the-invoice-is-the-close.jpg`,
  post_1_alt: 'A desk with an open laptop',
  post_1_read: '6',
  post_2_title: 'Price the finished job',
  post_2_category: 'Pricing',
  post_2_excerpt: 'Hourly rates punish you for getting faster. Price the result the client is paying for.',
  post_2_url: `${SITE}/blog/posts/price-the-finished-job.html`,
  post_2_image: `${SITE}/blog/assets/img/covers/price-the-finished-job.jpg`,
  post_2_alt: 'A camera on a tripod',
  post_2_read: '5',
  unsubscribe_url: `${SITE}/api/journal/unsubscribe`,
  subscriber_email: 'jordan@brightlinestudio.com',
  unsubscribed_date: 'December 19, 2026',
  journal_url: `${SITE}/blog/`,
};

module.exports = { TEMPLATES: T, SAMPLE };
