import { mock } from "bun:test";
import assert from "node:assert/strict";
import type Stripe from "stripe";
mock.module("@tanstack/react-start/server-only", () => ({}));
Object.assign(process.env, {
  NEXT_PUBLIC_APP_URL: "https://app.example.test",
  NEXT_PUBLIC_STRIPE_MODE: "test",
  NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_MONTHLY: "price_email_month",
  NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_YEARLY: "price_email_year",
  NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID: "price_email_lifetime",
});
let writes = 0;
let confirmationWriteFloor: number | null = null;
const confirmations: Record<string, unknown>[] = [];
const legacy: Record<string, unknown>[] = [];
mock.module("@/services/billing/purchase-email", () => ({
  sendPurchaseConfirmation: async (input: Record<string, unknown>) => {
    assert.ok(writes > 0, "durable purchase/access must precede email");
    if (confirmationWriteFloor !== null)
      assert.ok(
        writes > confirmationWriteFloor,
        "this confirmation must follow its durable access write",
      );
    confirmations.push(input);
  },
}));
mock.module("@/services/billing/onboarding", () => ({
  findOrCreateGuestCheckoutUser: async () => "user_owned",
  sendCheckoutOnboardingEmail: async (input: Record<string, unknown>) =>
    legacy.push(input),
}));
mock.module("@/services/email", () => ({
  emailService: {
    sendSubscriptionWelcomeEmail: async () => ({ success: true }),
  },
}));
let session = {
  id: "cs_original",
  mode: "subscription",
  status: "complete",
  payment_status: "paid",
  customer: "cus_owned",
  subscription: "sub_owned",
  client_reference_id: "user_owned",
  created: 100,
  invoice: "in_initial",
  metadata: {
    priceId: "price_email_month",
    purchaseEmailContract: "immediate-v1",
  },
  customer_details: { email: "buyer@example.test" },
};
const invoice = (id = "in_initial", created = 101) => ({
  id,
  created,
  test_clock: null as string | null,
  status: "paid",
  billing_reason: "subscription_create",
  customer: "cus_owned",
  currency: "usd",
  parent: { subscription_details: { subscription: "sub_owned" } },
  lines: {
    has_more: false,
    data: [
      {
        period: { start: 101, end: 200 },
        pricing: { price_details: { price: session.metadata.priceId } },
        parent: {
          type: "subscription_item_details",
          subscription_item_details: {
            proration: false,
            subscription: "sub_owned",
          },
        },
      },
    ],
  },
});
let candidate = invoice();
let history = { data: [candidate], has_more: false };
const invoiceQueries: Stripe.InvoiceListParams[] = [];
let sessionsMore = false;
let customerMapped = true;
let originalCheckoutExists = true;
let subscriptionStatus = "active";
const subscription = () => ({
  id: "sub_owned",
  customer: "cus_owned",
  status: subscriptionStatus,
  metadata: {},
  items: { data: [{ price: { id: session.metadata.priceId } }] },
  current_period_start: 101,
  current_period_end: 200,
  created: 100,
  trial_start: null,
  trial_end: null,
  cancel_at: null,
  canceled_at: null,
  ended_at: null,
});
mock.module("@/utils/stripe/config", () => ({
  stripe: {
    checkout: {
      sessions: {
        retrieve: async () => session,
        list: async () => ({
          data: originalCheckoutExists ? [session] : [],
          has_more: sessionsMore,
        }),
        listLineItems: async () => ({ data: [] }),
      },
    },
    invoices: {
      retrieve: async () => candidate,
      list: async (params: Stripe.InvoiceListParams) => {
        invoiceQueries.push(params);
        assert.equal(params.subscription, "sub_owned");
        assert.equal(params.status, "paid");
        assert.equal(params.limit, 3);
        // Test Clock public timestamps need not behave like the provider's created filter.
        if (candidate.test_clock && params.created !== undefined)
          return { ...history, data: [] };
        const created = params.created;
        return {
          ...history,
          data: history.data.filter((row) => {
            if (typeof created === "number") return row.created === created;
            return (
              (!created ||
                created.gte === undefined ||
                row.created >= created.gte) &&
              (!created ||
                created.lte === undefined ||
                row.created <= created.lte)
            );
          }),
        };
      },
    },
    subscriptions: { retrieve: async () => subscription() },
    paymentIntents: { retrieve: async () => ({}) },
  },
}));
mock.module("@/lib/db/repositories/billing.repository", () => ({
  BillingRepository: {
    findCustomerByStripeId: async () =>
      customerMapped ? { userId: "user_owned" } : null,
    findPriceById: async () => ({ currency: "usd" }),
    upsertCustomer: async (input: object) => {
      writes++;
      return input;
    },
    upsertSubscription: async (input: object) => {
      writes++;
      return input;
    },
  },
}));
mock.module("@/lib/db/repositories/user.repository", () => ({
  UserRepository: { updateBillingDetails: async () => {} },
}));
const events = new Map<string, string>();
mock.module("@/lib/db/repositories/stripe-webhook-event.repository", () => ({
  STRIPE_WEBHOOK_EVENT_PROCESSING_TIMEOUT_SECONDS: 600,
  STRIPE_WEBHOOK_EVENT_STATUS: {
    completed: "completed",
    failed: "failed",
    processing: "processing",
  },
  StripeWebhookEventRepository: {
    insertProcessing: async ({ eventId }: { eventId: string }) => {
      if (events.has(eventId)) return null;
      events.set(eventId, "processing");
      return {};
    },
    findByEventId: async (id: string) =>
      events.has(id) ? { status: events.get(id), updatedAt: new Date() } : null,
    markCompleted: async (id: string) => events.set(id, "completed"),
    markFailed: async (id: string) => events.set(id, "failed"),
    reclaimFailed: async (id: string) => {
      events.set(id, "processing");
      return {};
    },
  },
}));
const { confirmStripeSubscriptionPurchase } = await import(
  "../../services/billing/stripe-purchase-email"
);
const { handleStripeWebhookEvent } = await import(
  "../../services/billing/webhook"
);
const event = (id: string, type: string, object: object) =>
  ({ id, type, created: 101, data: { object } }) as Stripe.Event;
await handleStripeWebhookEvent(
  event("lifecycle", "customer.subscription.updated", {
    id: "sub_owned",
    customer: "cus_owned",
  }),
);
assert.equal(confirmations.length, 0);
// The invoice can arrive before checkout completes; the customer already linked on the server wins.
await handleStripeWebhookEvent(
  event("invoice-first", "invoice.paid", candidate),
);
assert.equal(confirmations.length, 1);
assert.equal(confirmations[0].checkoutSessionId, "cs_original");
assert.equal(confirmations[0].guest, false);
await handleStripeWebhookEvent(
  event("invoice-first", "invoice.paid", candidate),
);
assert.equal(confirmations.length, 1);
await handleStripeWebhookEvent(
  event("checkout-sibling", "checkout.session.completed", session),
);
assert.equal(confirmations.at(-1)!.checkoutSessionId, "cs_original"); // same durable email key across event types
for (const priceId of ["price_email_month", "price_email_year"]) {
  session.metadata.priceId = priceId;
  candidate = invoice();
  history = { data: [candidate], has_more: false };
  await confirmStripeSubscriptionPurchase(candidate.id);
  assert.equal(confirmations.at(-1)!.kind, "subscription");
}
session.metadata.purchaseEmailContract = "trial-v1";
candidate = {
  ...invoice("in_after_trial", 150),
  billing_reason: "subscription_cycle",
};
history = { data: [candidate, invoice()], has_more: false };
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.at(-1)!.checkoutSessionId, "cs_original");
session.client_reference_id = null as unknown as string;
await handleStripeWebhookEvent(
  event("guest-subscription", "checkout.session.completed", session),
);
assert.equal(confirmations.at(-1)!.guest, true);
assert.equal(legacy.length, 0);
session.client_reference_id = "user_owned";
const count = confirmations.length;
// A late free-trial invoice is not a purchase while the subscription is active.
candidate = invoice();
candidate.lines.data = [];
history = { data: [candidate], has_more: false };
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, count);
candidate = {
  ...invoice("in_renewal", 200),
  billing_reason: "subscription_cycle",
};
history = {
  data: [
    candidate,
    { ...invoice("in_first_paid", 150), billing_reason: "subscription_cycle" },
  ],
  has_more: true,
};
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, count);
// Renewals are excluded before price checks, even when the result list is cut off.
candidate.lines.data[0].pricing.price_details.price = "price_changed_plan";
session.metadata.priceId = "price_retired_original";
await handleStripeWebhookEvent(
  event("changed-price-renewal", "invoice.paid", candidate),
);
assert.equal(events.get("changed-price-renewal"), "completed");
assert.equal(confirmations.length, count);
session.metadata.priceId = "price_email_month";
customerMapped = false;
await handleStripeWebhookEvent(
  event("unowned-invoice", "invoice.paid", candidate),
);
assert.equal(events.get("unowned-invoice"), "completed");
customerMapped = true;
originalCheckoutExists = false;
await handleStripeWebhookEvent(
  event("historical-non-checkout", "invoice.paid", candidate),
);
assert.equal(events.get("historical-non-checkout"), "completed");
originalCheckoutExists = true;
assert.equal(confirmations.length, count);
history = { data: [candidate], has_more: true };
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /unresolved/,
);
history = { data: [], has_more: false };
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /unresolved/,
);
session.client_reference_id = "foreign";
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /binding/,
);
session.client_reference_id = "user_owned";
sessionsMore = true;
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /ambiguous/,
);
sessionsMore = false;
session.metadata.purchaseEmailContract = "";
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, count);
// A fully discounted first payment is detected by paid status and line item, not by amount > 0.
session.metadata.purchaseEmailContract = "immediate-v1";
candidate = Object.assign(invoice(), { total: 0, amount_paid: 0 });
history = { data: [candidate], has_more: false };
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, count + 1);
subscriptionStatus = "incomplete";
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /confirmed subscription/,
);
subscriptionStatus = "active";
// Normal histories use the provider's inclusive created-at window.
candidate = invoice();
history = {
  data: [
    invoice("in_before_checkout", 99),
    candidate,
    invoice("in_later", 102),
  ],
  has_more: false,
};
const ordinaryCount = confirmations.length;
confirmationWriteFloor = writes;
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, ordinaryCount + 1);
const ordinaryQuery = invoiceQueries.at(-1)!;
assert.equal(typeof ordinaryQuery.created, "object");
assert.equal(
  (ordinaryQuery.created as Stripe.RangeQueryParam).gte,
  session.created,
);
assert.equal(
  (ordinaryQuery.created as Stripe.RangeQueryParam).lte,
  candidate.created,
);

const clockInvoice = (id = "in_initial", created = 101) => ({
  ...invoice(id, created),
  test_clock: "clock_owned",
});
candidate = clockInvoice();
history = {
  data: [
    clockInvoice("in_before_checkout", 99),
    candidate,
    clockInvoice("in_later", 102),
  ],
  has_more: false,
};
const clockCount = confirmations.length;
confirmationWriteFloor = writes;
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, clockCount + 1);
assert.equal(confirmations.at(-1)!.checkoutSessionId, session.id);

// A cut-off result list cannot prove the first payment after local filtering.
history = {
  data: [candidate, clockInvoice("in_later", 102)],
  has_more: true,
};
await assert.rejects(
  confirmStripeSubscriptionPurchase(candidate.id),
  /unresolved/,
);
assert.equal(confirmations.length, clockCount + 1);
// A matching ID is not proof of payment when its timestamp is outside the window.
for (const created of [session.created - 1, candidate.created + 1]) {
  history = { data: [{ ...candidate, created }], has_more: false };
  await assert.rejects(
    confirmStripeSubscriptionPurchase(candidate.id),
    /unresolved/,
  );
}
assert.equal(confirmations.length, clockCount + 1);

session.metadata.purchaseEmailContract = "trial-v1";
const freeTrial = clockInvoice();
freeTrial.lines.data = [];
candidate = {
  ...clockInvoice("in_first_after_trial", 150),
  billing_reason: "subscription_cycle",
};
history = { data: [candidate, freeTrial], has_more: false };
confirmationWriteFloor = writes;
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, clockCount + 2);
candidate = freeTrial;
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, clockCount + 2);
candidate = {
  ...clockInvoice("in_clock_renewal", 200),
  billing_reason: "subscription_cycle",
};
history = {
  data: [
    candidate,
    {
      ...clockInvoice("in_first_after_trial", 150),
      billing_reason: "subscription_cycle",
    },
    freeTrial,
  ],
  has_more: true,
};
await confirmStripeSubscriptionPurchase(candidate.id);
assert.equal(confirmations.length, clockCount + 2);
confirmationWriteFloor = null;
for (const guest of [false, true]) {
  session = {
    ...session,
    mode: "payment",
    subscription: null as unknown as string,
    metadata: {
      priceId: "price_email_lifetime",
      purchaseEmailContract: "immediate-v1",
    },
    client_reference_id: guest ? (null as unknown as string) : "user_owned",
  };
  await handleStripeWebhookEvent(
    event(`lifetime-${guest}`, "checkout.session.completed", session),
  );
  assert.equal(confirmations.at(-1)!.guest, guest);
  assert.equal(confirmations.at(-1)!.kind, "lifetime");
}
const before = confirmations.length;
session.payment_status = "unpaid";
await handleStripeWebhookEvent(
  event("unpaid", "checkout.session.completed", session),
);
assert.equal(confirmations.length, before);
session.metadata.purchaseEmailContract = "";
session.payment_status = "paid";
await handleStripeWebhookEvent(
  event("legacy-guest", "checkout.session.completed", session),
);
assert.equal(legacy.length, 1);
const { classifyPolarInitialFunding } = await import(
  "../../services/billing/polar-subscriptions"
);
const funding = (orderId: string, from: number) =>
  ({
    orderId,
    from: new Date(from),
    through: new Date(from + 1000),
    itemId: "item",
    orderCreatedAt: new Date(from),
    offer: {},
  }) as never;
assert.equal(
  classifyPolarInitialFunding([funding("first", 1)], "first", false),
  "initial",
);
assert.equal(
  classifyPolarInitialFunding(
    [funding("first", 1), funding("renewal", 2)],
    "renewal",
    true,
  ),
  "renewal",
);
assert.equal(
  classifyPolarInitialFunding([funding("first", 1)], "first", true),
  "unknown",
);
assert.equal(classifyPolarInitialFunding([], "first", false), "unknown");
assert.equal(
  classifyPolarInitialFunding([funding("a", 1), funding("b", 1)], "a", false),
  "unknown",
);
console.log(
  "Initial invoice/order eligibility, trial conversion, renewal exclusion, original binding and event ordering passed (controlled provider/storage).",
);
