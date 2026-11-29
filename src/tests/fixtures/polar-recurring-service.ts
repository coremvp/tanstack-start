import { mock } from "bun:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

mock.module("@tanstack/react-start/server-only", () => ({}));
const ids = Object.fromEntries(
  [
    "checkout",
    "subscription",
    "customer",
    "organization",
    "product",
    "price",
    "user",
    "order",
    "item",
  ].map((key) => [key, randomUUID()]),
);
Object.assign(process.env, {
  PAYMENT_PROVIDER: "polar",
  POLAR_ENVIRONMENT: "sandbox",
  POLAR_ORGANIZATION_ID: ids.organization,
  POLAR_PRO_PRODUCT_ID_MONTHLY: ids.product,
  POLAR_WEBHOOK_SECRET: "fixture-signing-secret",
  NEXT_PUBLIC_APP_URL: "https://app.example.test",
});
const from = new Date(Date.now() - 60_000).toISOString();
const through = new Date(Date.now() + 86_400_000).toISOString();
const price = {
  id: ids.price,
  product_id: ids.product,
  source: "catalog",
  amount_type: "fixed",
  price_currency: "usd",
  price_amount: 6500,
  is_archived: false,
};
const product = {
  id: ids.product,
  organization_id: ids.organization,
  name: "Pro",
  description: null,
  is_recurring: true,
  is_archived: false,
  recurring_interval: "month",
  recurring_interval_count: 1,
  prices: [price],
};
let user: { id: string; email: string; is_anonymous: boolean } | null = {
  id: ids.user,
  email: "buyer@example.test",
  is_anonymous: false,
};
let saved: Record<string, unknown> | null = null;
const getSaved = (): Record<string, unknown> => saved ?? {};
let existing: Record<string, unknown> | null = null;
let purchases: Record<string, unknown>[] = [];
let externalId: string | null = ids.user;
const subscription = {
  id: ids.subscription,
  checkout_id: ids.checkout,
  customer_id: ids.customer,
  product_id: ids.product,
  created_at: from,
  modified_at: from,
  status: "active",
  amount: 6500,
  currency: "usd",
  recurring_interval: "month",
  recurring_interval_count: 1,
  current_period_start: from,
  current_period_end: through,
  trial_start: null as string | null,
  trial_end: null as string | null,
  cancel_at_period_end: false,
  ends_at: null,
  ended_at: null,
  customer: {
    id: ids.customer,
    organization_id: ids.organization,
    external_id: ids.user as string | null,
  },
  product,
  prices: [price],
};
const order = {
  id: ids.order,
  subscription_id: ids.subscription,
  checkout_id: ids.checkout,
  customer_id: ids.customer,
  product_id: ids.product,
  created_at: from,
  billing_reason: "subscription_create",
  paid: true,
  status: "paid",
  currency: "usd",
  subtotal_amount: 6500,
  discount_amount: 0,
  net_amount: 6500,
  tax_amount: 0,
  total_amount: 6500,
  customer: { id: ids.customer, organization_id: ids.organization },
  items: [
    {
      id: ids.item,
      product_price_id: ids.price,
      proration: false,
      amount: 6500,
      tax_amount: 0,
      start_timestamp: from,
      end_timestamp: through,
    },
  ],
};
let orders = [order];
let totalCount = 1;
const checkoutCreate = mock(async (_input: unknown) => ({
  id: ids.checkout,
  organization_id: ids.organization,
  product_id: ids.product,
  product_price_id: ids.price,
  product_price: price,
  product,
  status: "open",
  amount: 6500,
  discount_amount: 0,
  net_amount: 6500,
  tax_amount: null,
  tax_behavior: null,
  total_amount: 6500,
  currency: "usd",
  customer_id: null,
  customer_email: null,
  external_customer_id: null,
  subscription_id: null,
  url: "https://sandbox.polar.sh/checkout/fixture",
}));
let checkoutSubscriptionId: string | null = null;
let purchaseContract = false;
const checkoutGet = mock(async () => ({
  metadata: purchaseContract ? { purchaseEmailContract: "v1" } : {},
  status: "succeeded",
  organization_id: ids.organization,
  subscription_id: checkoutSubscriptionId,
  customer_id: ids.customer,
  product_id: ids.product,
  product_price_id: ids.price,
  external_customer_id: externalId,
}));
const customerSessionsCreate = mock(async () => ({
  customer_portal_url: "https://sandbox.polar.sh/purchases/fixture",
  token: "must-never-return",
}));
const reconcile = mock(async (...args: unknown[]) => ({
  ...(args[0] as Record<string, unknown>),
  fundedFrom: new Date(from),
  fundedThrough: new Date(through),
  reconciliationRequired: false,
}));
const stripePortal = mock(async (_input: unknown) => ({
  url: "https://billing.stripe.com/p/session/fixture",
}));
const stripeRetrieve = mock(async () => ({ customer: "cus_owned_older" }));
mock.module("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: { getUser: async () => ({ data: { user }, error: null }) },
  }),
}));
mock.module("@/lib/db/repositories/polar.repository", () => ({
  PolarRepository: {
    createCheckout: async (row: Record<string, unknown>) => {
      saved = row;
    },
    findCheckout: async () => saved,
    listPurchases: async () => purchases,
  },
}));
mock.module("@/lib/db/repositories/polar-subscription.repository", () => ({
  PolarSubscriptionRepository: {
    findById: async () => existing,
    listByUserId: async () => (existing ? [existing] : []),
    reconcile,
  },
}));
mock.module("@/lib/db/repositories/billing.repository", () => ({
  BillingRepository: {
    listSubscriptionsByUserId: async () => [{ id: "sub_owned" }],
    findCustomerByUserId: async () => ({
      stripeCustomerId: "cus_latest_different",
    }),
  },
}));
mock.module("@/services/billing/service", () => ({
  checkoutWithStripe: async () => ({
    checkoutUrl: "https://checkout.stripe.com/fixture",
  }),
}));
mock.module("@/utils/stripe/config", () => ({
  stripe: {
    subscriptions: { retrieve: stripeRetrieve },
    billingPortal: { sessions: { create: stripePortal } },
  },
}));
mock.module("@/lib/polar/client", () => ({
  getPolar: () => ({
    products: { get: async () => product },
    checkouts: { create: checkoutCreate, get: checkoutGet },
    subscriptions: { get: async () => subscription },
    orders: {
      list: async () => ({
        items: orders,
        pagination: { total_count: totalCount },
      }),
      get: async () => ({
        ...order,
        customer: { ...order.customer, external_id: externalId },
      }),
    },
    customerSessions: { create: customerSessionsCreate },
  }),
}));

const { reconcilePolarSubscription } = await import(
  "../../services/billing/polar-subscriptions"
);
const { checkoutSubscription } = await import(
  "../../services/billing/checkout"
);
const { createOwnedBillingPortal } = await import(
  "../../services/billing/portal"
);

assert.ok((await checkoutSubscription("tier-pro", "monthly")).checkoutUrl);
assert.equal(getSaved().purpose, "subscription");
assert.equal(getSaved().billingPeriod, "monthly");
assert.equal(getSaved().userId, ids.user);
await reconcilePolarSubscription(ids.subscription, "subscription.created");
assert.deepEqual(reconcile.mock.calls.at(-1)?.[1], []);
assert.equal(
  (reconcile.mock.calls.at(-1)?.[0] as { trialVerified: boolean })
    .trialVerified,
  false,
);
checkoutSubscriptionId = randomUUID();
await assert.rejects(
  reconcilePolarSubscription(ids.subscription, "subscription.active"),
);
checkoutSubscriptionId = null;
await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  order as never,
);
assert.equal(
  (reconcile.mock.calls.at(-1)?.[1] as { orderId: string }[])[0].orderId,
  ids.order,
);
assert.equal(getSaved().purchasedAt, undefined);

subscription.status = "trialing";
subscription.trial_start = from;
subscription.trial_end = through;
orders = [];
await reconcilePolarSubscription(ids.subscription, "subscription.updated");
assert.equal(
  (reconcile.mock.calls.at(-1)?.[0] as { trialVerified: boolean })
    .trialVerified,
  true,
);
assert.deepEqual(reconcile.mock.calls.at(-1)?.[1], []);
await reconcilePolarSubscription(ids.subscription, "order.refunded");
assert.equal(
  (reconcile.mock.calls.at(-1)?.[0] as { trialVerified: boolean })
    .trialVerified,
  false,
);

subscription.status = "active";
orders = [order];
totalCount = 11;
await reconcilePolarSubscription(ids.subscription, "subscription.cycled");
assert.equal(reconcile.mock.calls.at(-1)?.[1], undefined);
assert.equal(reconcile.mock.calls.at(-1)?.[3], true);
await reconcilePolarSubscription(ids.subscription, "order.paid", {
  ...order,
  billing_reason: "subscription_cycle",
  checkout_id: null,
} as never);
assert.ok(
  (reconcile.mock.calls.at(-1)?.[1] as { orderId: string }[]).some(
    (candidate) => candidate.orderId === ids.order,
  ),
);
// A cut-off result list cannot make an older billing period count as the trigger.
await reconcilePolarSubscription(ids.subscription, "order.paid", {
  ...order,
  items: [
    {
      ...order.items[0],
      start_timestamp: new Date(
        new Date(from).getTime() - 86_400_000,
      ).toISOString(),
    },
  ],
} as never);
assert.equal(reconcile.mock.calls.at(-1)?.[1], undefined);
totalCount = 1;

const callsBefore = checkoutCreate.mock.calls.length;
user = null;
assert.ok((await checkoutSubscription("tier-pro", "monthly")).errorRedirect);
assert.equal(checkoutCreate.mock.calls.length, callsBefore);
user = { id: ids.user, email: "buyer@example.test", is_anonymous: true };
assert.ok((await checkoutSubscription("tier-pro", "monthly")).errorRedirect);
assert.equal(checkoutCreate.mock.calls.length, callsBefore);
user.is_anonymous = false;
assert.ok((await checkoutSubscription("tier-pro", "yearly")).errorRedirect);
assert.equal(checkoutCreate.mock.calls.length, callsBefore);

externalId = null;
subscription.customer.external_id = null;
purchases = [
  {
    userId: ids.user,
    environment: "sandbox",
    organizationId: ids.organization,
    customerId: ids.customer,
    orderId: ids.order,
  },
];
assert.ok((await checkoutSubscription("tier-pro", "monthly")).checkoutUrl);
assert.equal(getSaved().customerId, ids.customer);
assert.equal(
  (checkoutCreate.mock.calls.at(-1)?.[0] as { customer_id: string })
    .customer_id,
  ids.customer,
);
await reconcilePolarSubscription(ids.subscription, "subscription.active");
externalId = randomUUID();
assert.ok((await checkoutSubscription("tier-pro", "monthly")).errorRedirect);

// The same returning-guest rule also applies to a later lifetime checkout.
const { checkoutLifetime } = await import("../../services/billing/checkout");
process.env.POLAR_INDIVIDUAL_PRODUCT_ID = ids.product;
product.is_recurring = false;
externalId = null;
assert.ok((await checkoutLifetime("tier-individual")).checkoutUrl);
assert.equal(getSaved().customerId, ids.customer);
assert.equal(
  (checkoutCreate.mock.calls.at(-1)?.[0] as { customer_id: string })
    .customer_id,
  ids.customer,
);
externalId = randomUUID();
assert.ok((await checkoutLifetime("tier-individual")).errorRedirect);

assert.deepEqual(
  await createOwnedBillingPortal("stripe:subscription:sub_foreign"),
  { error: "billing_portal_unavailable" },
);
assert.equal(stripePortal.mock.calls.length, 0);
assert.deepEqual(
  await createOwnedBillingPortal("stripe:subscription:sub_owned"),
  { url: "https://billing.stripe.com/p/session/fixture" },
);
assert.equal(
  (stripePortal.mock.calls[0]?.[0] as { customer: string }).customer,
  "cus_owned_older",
);
assert.equal(
  (stripePortal.mock.calls[0]?.[0] as { return_url: string }).return_url,
  "https://app.example.test/dashboard/billing",
);
existing = { userId: ids.user, customerId: ids.customer };
assert.deepEqual(
  await createOwnedBillingPortal(`polar:subscription:${ids.subscription}`),
  { url: "https://sandbox.polar.sh/purchases/fixture" },
);
existing.userId = randomUUID();
assert.deepEqual(
  await createOwnedBillingPortal(`polar:subscription:${ids.subscription}`),
  { error: "billing_portal_unavailable" },
);
assert.equal(customerSessionsCreate.mock.calls.length, 1);
console.log(
  "Recurring checkout, full readback, bounded discovery, trial and owned portal contracts passed (mocked provider/repository).",
);

// A new confirmation email needs a verified payment; a missing email record is not proof of one.
product.is_recurring = true;
externalId = ids.user;
subscription.customer.external_id = ids.user;
subscription.status = "active";
subscription.trial_start = null;
subscription.trial_end = null;
existing = null;
orders = [order];
totalCount = 1;
checkoutSubscriptionId = ids.subscription;
assert.ok((await checkoutSubscription("tier-pro", "monthly")).checkoutUrl);
purchaseContract = true;
const lifecycleOnly = await reconcilePolarSubscription(
  ids.subscription,
  "subscription.active",
);
assert.equal(lifecycleOnly.purchaseConfirmation, undefined);
const initialPaid = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  order as never,
);
assert.equal(
  initialPaid.purchaseConfirmation?.checkoutSessionId,
  `polar:${ids.checkout}`,
);
assert.equal(initialPaid.purchaseConfirmation?.email, "buyer@example.test");
const trialOrder = {
  ...order,
  subtotal_amount: 0,
  net_amount: 0,
  total_amount: 0,
  items: [{ ...order.items[0], product_price_id: null, amount: 0 }],
};
orders = [trialOrder as never];
subscription.status = "trialing";
subscription.trial_start = from;
subscription.trial_end = through;
const trialOnly = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  trialOrder as never,
);
assert.equal(trialOnly.purchaseConfirmation, undefined);
subscription.status = "active";
const converted = { ...order, billing_reason: "subscription_cycle" };
orders = [trialOrder as never, converted];
const conversion = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  converted as never,
);
assert.equal(
  conversion.purchaseConfirmation?.checkoutSessionId,
  `polar:${ids.checkout}`,
);
const renewal = {
  ...converted,
  id: randomUUID(),
  items: [
    {
      ...order.items[0],
      start_timestamp: new Date(new Date(from).getTime() + 1000).toISOString(),
    },
  ],
};
orders = [converted, renewal];
totalCount = 20;
const renewed = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  renewal as never,
);
assert.equal(renewed.purchaseConfirmation, undefined);
orders = [converted];
totalCount = 20;
await assert.rejects(
  reconcilePolarSubscription(
    ids.subscription,
    "order.paid",
    converted as never,
  ),
  /unresolved/,
);
console.log(
  "Initial Polar funding, lifecycle-before-order, trial conversion and bounded renewal exclusions passed (controlled provider/repository).",
);

// If we can't tell whether an earlier payment happened, don't treat it as an unpaid trial.
const unknownPaid = {
  ...converted,
  id: randomUUID(),
  product_id: randomUUID(),
  created_at: new Date(new Date(from).getTime() - 1000).toISOString(),
  items: [
    {
      ...order.items[0],
      product_price_id: randomUUID(),
      start_timestamp: new Date(new Date(from).getTime() - 1000).toISOString(),
    },
  ],
};
orders = [converted, unknownPaid];
totalCount = 2;
await assert.rejects(
  reconcilePolarSubscription(
    ids.subscription,
    "order.paid",
    converted as never,
  ),
  /unresolved/,
);
assert.equal(
  reconcile.mock.calls.at(-1)?.[3],
  false,
  "email ambiguity must not add an access quarantine",
);
orders = [converted, renewal, unknownPaid];
totalCount = 30;
const knownRenewal = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  renewal as never,
);
assert.equal(knownRenewal.purchaseConfirmation, undefined);
subscription.trial_start = null;
subscription.trial_end = null;
orders = [trialOrder as never, converted];
totalCount = 2;
await assert.rejects(
  reconcilePolarSubscription(
    ids.subscription,
    "order.paid",
    converted as never,
  ),
  /unresolved/,
);
const discounted = {
  ...order,
  discount_amount: 6500,
  net_amount: 0,
  total_amount: 0,
};
orders = [discounted];
totalCount = 1;
const freeInitial = await reconcilePolarSubscription(
  ids.subscription,
  "order.paid",
  discounted as never,
);
assert.equal(
  freeInitial.purchaseConfirmation?.checkoutSessionId,
  `polar:${ids.checkout}`,
);
console.log(
  "Unknown nontrial paid history fails email eligibility without changing access; fully discounted funding remains eligible.",
);
