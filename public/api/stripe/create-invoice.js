const Stripe = require('stripe');
const {
  HALF_FROM_DOLLARS,
  PACKAGE_SOURCE,
  addMonthsUnix,
  analyzePackageServices,
  buildAdminMailto,
  buildRetainerBillingNote,
  buildSetupThenMonthlyBillingNote,
  buildServicesHtml,
  buildServicesText,
  createRetainerFirstInvoice,
  ensureSubscriptionInvoiceReady,
  cacheInvoiceCreateResult,
  claimDedupeKey,
  formatCommitmentTerm,
  formatDateFromUnix,
  formatLongDate,
  formatUsdFromCents,
  getCachedInvoiceCreateResult,
  isBrandOrder,
  parseBillingAnchorUnix,
  releaseDedupeKey,
  sendSiteEmail,
  setCors,
  splitHalves,
  validateServicesPayload,
} = require('./stripe-package-shared');
const { isThrowawayEmail, THROWAWAY_EMAIL_MESSAGE } = require('../_lib/throwaway-email');
const { studioInbox } = require('../_lib/email/send');
const { verifyTurnstile } = require('../_lib/turnstile');

const DEFAULT_DAYS_UNTIL_DUE = 30;

async function ensureStripeCustomer(stripe, customer) {
  const existingCustomers = await stripe.customers.list({
    email: customer.email.trim().toLowerCase(),
    limit: 1,
  });

  let stripeCustomer = existingCustomers.data[0];
  if (!stripeCustomer) {
    stripeCustomer = await stripe.customers.create({
      email: customer.email.trim(),
      name: customer.name.trim(),
      phone: customer.phone?.trim() || undefined,
      metadata: { source: 'service-package-builder' },
    });
  } else if (customer.name || customer.phone) {
    stripeCustomer = await stripe.customers.update(stripeCustomer.id, {
      name: customer.name?.trim() || stripeCustomer.name,
      phone: customer.phone?.trim() || stripeCustomer.phone,
    });
  }

  return stripeCustomer;
}

async function sendPackageEmails({
  clientTemplateId,
  adminTemplateId,
  clientEmailParams,
  customer,
  refNumber,
  isSubscription,
  clientTemplate = isSubscription ? 'subscription-invoice' : 'package-invoice',
  studioParams = {},
}) {
  let emailWarning = null;
  try {
    const clientResult = await sendSiteEmail(
      clientTemplate,
      clientTemplateId,
      clientEmailParams,
      { to: customer.email.trim(), replyTo: 'info@cochranfilms.com', idempotencyKey: `${refNumber}-invoice-client` }
    );
    if (clientResult?.skipped && clientResult.reason !== 'throwaway-recipient') {
      emailWarning = 'Invoice created; email is not configured on the server, so no summary email was sent.';
    }
  } catch (emailError) {
    console.error('Client package email error:', emailError);
    emailWarning = isSubscription
      ? 'Subscription created; branded summary email could not be sent.'
      : 'Invoice created; branded summary email could not be sent.';
  }

  let adminEmailWarning = null;
  const adminEmail = studioInbox('money');
  {
    try {
      const adminResult = await sendSiteEmail('package-studio', adminTemplateId, {
        ...clientEmailParams,
        to_email: adminEmail,
        reply_to: customer.email.trim(),
        email_heading: isSubscription ? 'New Subscription Checkout' : 'New Service Package Request',
        email_intro: isSubscription
          ? `New subscription from ${customer.name.trim()} — first invoice pending.`
          : `New package from ${customer.name.trim()} — payment pending.`,
        cta_label: `Reply to ${customer.name.trim()}`,
        cta_url: buildAdminMailto(customer.name.trim(), customer.email.trim(), refNumber),
        cta_subtext: isSubscription ? 'Subscription created — first invoice pending' : 'Invoice created — payment pending',
        dashboard_hint: isSubscription
          ? 'View in Stripe Dashboard → Subscriptions'
          : 'View in Stripe Dashboard → Invoices',
        ...studioParams,
      }, { to: adminEmail, replyTo: customer.email.trim(), idempotencyKey: `${refNumber}-invoice-studio` });
      if (adminResult?.skipped) {
        adminEmailWarning = 'Admin notification could not be sent (email is not configured on the server).';
      }
    } catch (adminError) {
      console.error('Studio package email error:', adminError);
      adminEmailWarning = isSubscription
        ? 'Subscription created; admin notification email could not be sent.'
        : 'Invoice created; admin notification email could not be sent.';
    }
  }

  return { emailWarning, adminEmailWarning };
}

/**
 * The second half of a brand or character order. It waits in Stripe as a draft: when the work is finished, the studio opens
 * it and sends it, and the client gets the "it’s finished" email (webhook.js, invoice.finalized).
 */
async function saveSecondHalf(stripe, { customerId, metadata, refNumber, daysUntilDue, cents }) {
  const draft = await stripe.invoices.create({
    customer: customerId,
    collection_method: 'send_invoice',
    days_until_due: daysUntilDue,
    auto_advance: false,
    metadata,
    description: `Second half of ${refNumber}. Send this when the project is finished.`,
  }, { idempotencyKey: `${refNumber}-second-half` });
  await stripe.invoiceItems.create({
    customer: customerId,
    invoice: draft.id,
    description: `Second half of your project, ${refNumber}`,
    amount: cents,
    currency: 'usd',
  }, { idempotencyKey: `${refNumber}-second-half-line` });
  return draft;
}

async function createOneTimeInvoice(stripe, {
  customer,
  normalizedServices,
  refNumber,
  invoiceTotal,
  daysUntilDue,
  projectType,
  eventDate,
  date,
  inHalves = false,
}) {
  const stripeCustomer = await ensureStripeCustomer(stripe, customer);
  const brandOrder = isBrandOrder(normalizedServices);
  const halves = inHalves ? splitHalves(invoiceTotal) : null;
  const dueNow = halves ? halves.first / 100 : invoiceTotal;
  // Every line stays at its full price. What waits until the end comes off as a line of its own.
  const lines = halves
    ? [...normalizedServices, { name: 'Second half, when it’s finished', price: -halves.second / 100, quantity: 1, duration: '' }]
    : normalizedServices;
  const servicesText = buildServicesText(lines);
  const servicesTextTruncated =
    servicesText.length > 450 ? `${servicesText.slice(0, 447)}...` : servicesText;

  const metadata = {
    invoice_number: refNumber,
    source: PACKAGE_SOURCE,
    customer_name: customer.name.trim(),
    customer_email: customer.email.trim(),
    customer_phone: customer.phone?.trim() || 'Not provided',
    services_list: servicesTextTruncated,
    project_type: projectType?.trim() || '',
    event_date: eventDate?.trim() || '',
    ...(brandOrder ? { order_kind: 'brand', invoice_role: halves ? 'first_half' : 'full' } : {}),
    ...(halves ? { second_half: formatUsdFromCents(halves.second) } : {}),
  };

  const draftInvoice = await stripe.invoices.create({
    customer: stripeCustomer.id,
    collection_method: 'send_invoice',
    days_until_due: daysUntilDue,
    auto_advance: false,
    metadata,
    description: `Cochran Films service package — ${refNumber}`,
  });

  for (const service of normalizedServices) {
    const qty = Math.max(1, Number(service.quantity) || 1);
    const unitPrice = Number(service.price) || 0;
    const amountCents = Math.round(unitPrice * 100);

    await stripe.invoiceItems.create({
      customer: stripeCustomer.id,
      invoice: draftInvoice.id,
      description: service.duration ? `${service.name} — ${service.duration}` : service.name,
      quantity: qty,
      unit_amount: amountCents,
      currency: 'usd',
    });
  }

  if (halves) {
    await stripe.invoiceItems.create({
      customer: stripeCustomer.id,
      invoice: draftInvoice.id,
      description: 'Second half, billed when your project is finished',
      amount: -halves.second,
      currency: 'usd',
    });
  }

  const finalized = await stripe.invoices.finalizeInvoice(draftInvoice.id, {
    auto_advance: false,
  });

  const invoiceUrl = finalized.hosted_invoice_url;
  if (!invoiceUrl) {
    return { error: 'Invoice was created but no payment link is available. Check Stripe Dashboard.' };
  }

  let secondHalf = null;
  if (halves) {
    try {
      secondHalf = await saveSecondHalf(stripe, {
        customerId: stripeCustomer.id,
        refNumber,
        daysUntilDue,
        cents: halves.second,
        metadata: {
          ...metadata,
          invoice_role: 'second_half',
          first_invoice_id: finalized.id,
          services_list: `- Second half of your project: $${(halves.second / 100).toFixed(2)}`,
        },
      });
    } catch (secondError) {
      // The client can still pay the first half. The studio is told in its email to make the second one by hand.
      console.error('Second half draft error:', secondError);
    }
  }

  const projectDate = formatLongDate(date);
  const dueDate = new Date();
  dueDate.setDate(dueDate.getDate() + daysUntilDue);
  const paymentDueDate = formatLongDate(dueDate);
  const servicesHtml = buildServicesHtml(lines);
  const stripeInvoiceNumber = finalized.number || '';

  const clientTemplateId = process.env.EMAILJS_PACKAGE_TEMPLATE_ID;
  const adminTemplateId =
    process.env.EMAILJS_PACKAGE_ADMIN_TEMPLATE_ID || process.env.EMAILJS_PACKAGE_TEMPLATE_ID;

  const clientEmailParams = {
    to_email: customer.email.trim(),
    customer_name: customer.name.trim(),
    customer_email: customer.email.trim(),
    customer_phone: customer.phone?.trim() || 'Not provided',
    invoice_number: refNumber,
    stripe_invoice_number: stripeInvoiceNumber,
    total_amount: brandOrder ? formatUsdFromCents(Math.round(dueNow * 100)) : `$${invoiceTotal.toFixed(2)}`,
    order_total: formatUsdFromCents(Math.round(invoiceTotal * 100)),
    second_half: halves ? formatUsdFromCents(halves.second) : '',
    invoice_url: invoiceUrl,
    services_html: servicesHtml,
    services_list: servicesText,
    project_date: projectDate,
    payment_due_date: paymentDueDate,
    email_heading: 'Your Project Package Is Ready',
    email_intro:
      'Thank you for choosing Cochran Films. Your custom service package is summarized below. When you are ready, use the button to open your secure invoice and complete payment.',
    reply_to: customer.email.trim(),
    cta_label: 'View invoice & pay',
    cta_url: invoiceUrl,
    cta_subtext: 'Secure checkout · Stripe',
  };

  const { emailWarning, adminEmailWarning } = await sendPackageEmails({
    clientTemplateId,
    adminTemplateId,
    clientEmailParams,
    customer,
    refNumber,
    isSubscription: false,
    ...(brandOrder ? { clientTemplate: 'brand-invoice' } : {}),
    studioParams: {
      ...(brandOrder ? { email_heading: 'New Brand Order' } : {}),
      ...(halves
        ? {
            email_intro: secondHalf
              ? `New brand order from ${customer.name.trim()}, ${formatUsdFromCents(Math.round(invoiceTotal * 100))} in two halves. The first half was sent. The second half, ${formatUsdFromCents(halves.second)}, is waiting in Stripe as a draft. When the work is finished, open that draft and send it.`
              : `New brand order from ${customer.name.trim()}, ${formatUsdFromCents(Math.round(invoiceTotal * 100))} in two halves. The first half was sent. The draft for the second half could not be saved, so please make an invoice for ${formatUsdFromCents(halves.second)} in Stripe when the work is finished.`,
          }
        : {}),
    },
  });

  return {
    success: true,
    billingMode: 'one_time',
    invoiceId: finalized.id,
    invoiceNumber: refNumber,
    invoiceUrl,
    stripeInvoiceNumber,
    total: dueNow,
    ...(halves ? { orderTotal: invoiceTotal, later: halves.second / 100 } : {}),
    paymentDueDate,
    emailWarning,
    adminEmailWarning,
  };
}

async function createRetainerSubscription(stripe, {
  customer,
  normalizedServices,
  refNumber,
  invoiceTotal,
  daysUntilDue,
  projectType,
  eventDate,
  date,
  billingStartDate,
  packageAnalysis,
}) {
  const stripeCustomer = await ensureStripeCustomer(stripe, customer);
  const {
    catalog,
    priceId,
    commitmentMonths,
    line,
    billingModel,
    setupFee,
    monthlyFee,
  } = packageAnalysis;
  const isSetupThenMonthly = billingModel === 'setup_then_monthly';

  const servicesText = buildServicesText(normalizedServices);
  const servicesTextTruncated =
    servicesText.length > 450 ? `${servicesText.slice(0, 447)}...` : servicesText;

  const nowUnix = Math.floor(Date.now() / 1000);
  const billingAnchorUnix = parseBillingAnchorUnix({ billingStartDate, eventDate, date });
  const useFutureAnchor = billingAnchorUnix > nowUnix + 3600;
  const billingStartLabel = useFutureAnchor
    ? formatLongDate(billingStartDate || eventDate || date)
    : null;
  const serviceAnchorUnix = useFutureAnchor ? billingAnchorUnix : nowUnix;
  const useManualFirstInvoice = isSetupThenMonthly || useFutureAnchor;

  const subscriptionMetadata = {
    invoice_number: refNumber,
    source: PACKAGE_SOURCE,
    customer_name: customer.name.trim(),
    customer_email: customer.email.trim(),
    customer_phone: customer.phone?.trim() || 'Not provided',
    services_list: servicesTextTruncated,
    project_type: projectType?.trim() || '',
    event_date: eventDate?.trim() || '',
    catalog_id: line.id,
    subscription_name: catalog.name,
    billing_mode: 'subscription',
    subscription_model: billingModel,
    ...(isSetupThenMonthly
      ? {
          setup_fee: String(setupFee),
          monthly_fee: String(monthlyFee),
        }
      : { commitment_months: String(commitmentMonths) }),
    ...(billingStartLabel ? { billing_start_date: billingStartLabel } : {}),
  };

  const subscriptionParams = {
    customer: stripeCustomer.id,
    items: [{ price: priceId }],
    collection_method: 'send_invoice',
    days_until_due: daysUntilDue,
    proration_behavior: 'none',
    metadata: subscriptionMetadata,
  };

  if (!isSetupThenMonthly) {
    subscriptionParams.cancel_at = addMonthsUnix(serviceAnchorUnix, commitmentMonths);
  }

  if (useManualFirstInvoice) {
    // Setup + future-start plans: manual first invoice, then monthly renewals after trial_end.
    subscriptionParams.trial_end = addMonthsUnix(serviceAnchorUnix, 1);
  } else {
    subscriptionParams.expand = ['latest_invoice'];
  }

  const subscription = await stripe.subscriptions.create(subscriptionParams);

  const invoiceMetadata = {
    ...subscriptionMetadata,
    subscription_id: subscription.id,
    invoice_role: isSetupThenMonthly
      ? 'white_label_setup'
      : useFutureAnchor
        ? 'retainer_first_period'
        : 'subscription_initial',
  };

  let invoice;
  let invoiceError = null;

  if (useManualFirstInvoice) {
    const firstAmount = isSetupThenMonthly ? setupFee : Number(line.price);
    const firstDescription = isSetupThenMonthly ? 'one-time setup fee' : line.duration;
    const daysUntilFirstDue = useFutureAnchor
      ? Math.max(1, Math.ceil((billingAnchorUnix - nowUnix) / 86400))
      : daysUntilDue;
    try {
      invoice = await createRetainerFirstInvoice(stripe, {
        customerId: stripeCustomer.id,
        catalogName: catalog.name,
        lineDescription: firstDescription,
        amountCents: Math.round(Number(firstAmount) * 100),
        refNumber,
        daysUntilDue: daysUntilFirstDue,
        metadata: invoiceMetadata,
      });
    } catch (err) {
      invoiceError =
        err.message ||
        (isSetupThenMonthly
          ? 'Could not create the setup invoice.'
          : 'Could not create the first retainer invoice.');
    }
  } else {
    const result = await ensureSubscriptionInvoiceReady(stripe, subscription, invoiceMetadata);
    invoice = result.invoice;
    invoiceError = result.error;
  }

  const invoiceUrl = invoice?.hosted_invoice_url;
  if (!invoiceUrl) {
    return {
      error:
        invoiceError ||
        'Subscription was created but no payment link is available. Check Stripe Dashboard → Invoices for a draft invoice.',
      subscriptionId: subscription.id,
    };
  }

  const projectDate = formatLongDate(billingStartDate || eventDate || date);
  const paymentDueDate = invoice.due_date
    ? formatDateFromUnix(invoice.due_date)
    : formatLongDate(new Date(Date.now() + daysUntilDue * 86400000));
  const nextBillingUnix = useFutureAnchor
    ? subscription.trial_end || subscription.current_period_end
    : subscription.current_period_end;
  const nextBillingDate = nextBillingUnix ? formatDateFromUnix(nextBillingUnix) : '';
  const servicesHtml = buildServicesHtml(normalizedServices);
  const stripeInvoiceNumber = invoice.number || '';
  const commitmentTerm = isSetupThenMonthly ? '' : formatCommitmentTerm(commitmentMonths);
  const billingNote = isSetupThenMonthly
    ? buildSetupThenMonthlyBillingNote(monthlyFee, billingStartLabel)
    : buildRetainerBillingNote(commitmentMonths, billingStartLabel);

  const clientTemplateId =
    process.env.EMAILJS_PACKAGE_SUBSCRIPTION_CLIENT_TEMPLATE_ID ||
    process.env.EMAILJS_PACKAGE_TEMPLATE_ID;
  const adminTemplateId =
    process.env.EMAILJS_PACKAGE_SUBSCRIPTION_ADMIN_TEMPLATE_ID ||
    process.env.EMAILJS_PACKAGE_ADMIN_TEMPLATE_ID ||
    clientTemplateId;

  const clientEmailParams = {
    to_email: customer.email.trim(),
    customer_name: customer.name.trim(),
    customer_email: customer.email.trim(),
    customer_phone: customer.phone?.trim() || 'Not provided',
    invoice_number: refNumber,
    stripe_invoice_number: stripeInvoiceNumber,
    subscription_id: subscription.id,
    subscription_name: catalog.name,
    commitment_term: commitmentTerm,
    next_billing_date: nextBillingDate,
    billing_note: billingNote,
    total_amount: `$${invoiceTotal.toFixed(2)}`,
    invoice_url: invoiceUrl,
    services_html: servicesHtml,
    services_list: servicesText,
    project_date: projectDate,
    payment_due_date: paymentDueDate,
    email_heading: isSetupThenMonthly
      ? useFutureAnchor
        ? 'Your White-Label Plan Is Scheduled'
        : 'Your White-Label Plan Is Ready'
      : useFutureAnchor
        ? 'Your Retainer Is Scheduled'
        : 'Your Monthly Retainer Is Ready',
    email_intro: isSetupThenMonthly
      ? useFutureAnchor
        ? `Thank you for choosing Cochran Films. Your white-label plan begins ${billingStartLabel}. Your setup invoice is below — pay by ${paymentDueDate} to secure your package. Monthly renewals of $${Number(monthlyFee).toLocaleString('en-US')}/mo begin one month after your start date.`
        : `Thank you for choosing Cochran Films. Your white-label plan is summarized below. Open your secure setup invoice to activate your package — monthly renewals of $${Number(monthlyFee).toLocaleString('en-US')}/mo begin one month after setup is paid.`
      : useFutureAnchor
        ? `Thank you for choosing Cochran Films. Your retainer begins ${billingStartLabel}. Your first monthly invoice is below — pay by ${paymentDueDate} to secure your package. Renewals will bill on the same date each month through your commitment term.`
        : 'Thank you for choosing Cochran Films. Your monthly content retainer is summarized below. Open your secure invoice to activate your package — you will be billed on the same date each month through your commitment term.',
    reply_to: customer.email.trim(),
    cta_label: 'View invoice & pay',
    cta_url: invoiceUrl,
    cta_subtext: isSetupThenMonthly
      ? 'White-label plan · Secure checkout via Stripe'
      : 'Monthly retainer · Secure checkout via Stripe',
  };

  const { emailWarning, adminEmailWarning } = await sendPackageEmails({
    clientTemplateId,
    adminTemplateId,
    clientEmailParams,
    customer,
    refNumber,
    isSubscription: true,
  });

  return {
    success: true,
    billingMode: 'subscription',
    subscriptionModel: billingModel,
    subscriptionId: subscription.id,
    invoiceId: invoice.id,
    invoiceNumber: refNumber,
    invoiceUrl,
    stripeInvoiceNumber,
    total: invoiceTotal,
    paymentDueDate,
    nextBillingDate,
    commitmentTerm,
    emailWarning,
    adminEmailWarning,
  };
}

export default async function handler(req, res) {
  setCors(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecret) {
    console.error('STRIPE_SECRET_KEY is not configured');
    return res.status(500).json({ error: 'Payment system is not configured. Please contact Cochran Films.' });
  }

  try {
    const { customer, services, invoiceNumber, total, date, projectType, eventDate, billingStartDate, plan } =
      req.body || {};

    if (!customer?.email || !customer?.name) {
      return res.status(400).json({ error: 'Customer name and email are required.' });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(customer.email)) {
      return res.status(400).json({ error: 'A valid email address is required.' });
    }

    if (isThrowawayEmail(customer.email)) {
      console.warn('[invoice-spam] throwaway-email', { email: String(customer.email).trim() });
      return res.status(400).json({ error: THROWAWAY_EMAIL_MESSAGE });
    }

    const human = await verifyTurnstile(req, req.body, 'checkout');
    if (!human.ok) {
      console.warn('[invoice-spam] turnstile', { email: String(customer.email).trim() });
      return res.status(400).json({ error: human.error });
    }

    const validation = validateServicesPayload(services);
    if (!validation.ok) {
      return res.status(400).json({ error: validation.error });
    }

    const normalizedServices = validation.services;
    const computedTotal = validation.computedTotal;
    const clientTotal = Number(total);
    if (clientTotal > 0 && Math.abs(clientTotal - computedTotal) > 0.02) {
      return res.status(400).json({ error: 'Package total does not match catalog pricing. Please refresh and try again.' });
    }
    const invoiceTotal = computedTotal;

    const packageAnalysis = analyzePackageServices(normalizedServices);
    if (packageAnalysis.ok === false) {
      return res.status(400).json({ error: packageAnalysis.error });
    }

    const inHalves = plan === 'half';
    if (inHalves && (!isBrandOrder(normalizedServices) || invoiceTotal < HALF_FROM_DOLLARS)) {
      return res.status(400).json({ error: `Paying in two halves is for brand and character orders of $${HALF_FROM_DOLLARS.toLocaleString('en-US')} or more.` });
    }

    const refNumber = invoiceNumber || `CF-${Date.now()}`;
    const idempotencyKey = req.headers['x-idempotency-key'] || refNumber;
    const dedupeKey = `invoice:create:${idempotencyKey}`;
    const claimed = await claimDedupeKey(dedupeKey);
    if (!claimed) {
      const cached = getCachedInvoiceCreateResult(dedupeKey);
      if (cached?.invoiceUrl) {
        return res.status(200).json({ ...cached, duplicate: true });
      }
      return res.status(409).json({
        error: 'This invoice request is already being processed. Please wait a moment and check your email.',
        retryable: true,
      });
    }

    let stripe;
    try {
      stripe = new Stripe(stripeSecret);
      const daysUntilDue = Number(process.env.STRIPE_INVOICE_DAYS_UNTIL_DUE) || DEFAULT_DAYS_UNTIL_DUE;

      const successPayload =
        packageAnalysis.mode === 'subscription'
          ? await createRetainerSubscription(stripe, {
              customer,
              normalizedServices,
              refNumber,
              invoiceTotal,
              daysUntilDue,
              projectType,
              eventDate,
              date,
              billingStartDate,
              packageAnalysis,
            })
          : await createOneTimeInvoice(stripe, {
              customer,
              normalizedServices,
              refNumber,
              invoiceTotal,
              daysUntilDue,
              projectType,
              eventDate,
              date,
              inHalves,
            });

      if (successPayload.error) {
        await releaseDedupeKey(dedupeKey);
        return res.status(500).json({ error: successPayload.error });
      }

      cacheInvoiceCreateResult(dedupeKey, successPayload);
      return res.status(200).json(successPayload);
    } catch (innerError) {
      await releaseDedupeKey(dedupeKey);
      throw innerError;
    }
  } catch (error) {
    console.error('Stripe invoice error:', error);
    const message =
      error?.type === 'StripeInvalidRequestError'
        ? error.message
        : 'Failed to create invoice. Please try again or contact us directly.';
    return res.status(500).json({ error: message });
  }
}
