import { mock } from "bun:test";
import assert from "node:assert/strict";
import type { PolarCheckout } from "../../lib/db/models/polar";
mock.module("@tanstack/react-start/server-only", () => ({}));
process.env.POLAR_ENVIRONMENT = "sandbox";
const ids = {
  checkout: "11111111-1111-4111-8111-111111111111",
  organization: "22222222-2222-4222-8222-222222222222",
  product: "33333333-3333-4333-8333-333333333333",
  price: "44444444-4444-4444-8444-444444444444",
  customer: "55555555-5555-4555-8555-555555555555",
  user: "66666666-6666-4666-8666-666666666666",
  order: "77777777-7777-4777-8777-777777777777",
};
const buyerEmail = "buyer@example.com";
const saved = (): PolarCheckout => ({
  purpose: "lifetime",
  billingPeriod: null,
  subscriptionId: null,
  checkoutId: ids.checkout,
  organizationId: ids.organization,
  environment: "sandbox",
  productId: ids.product,
  priceId: ids.price,
  catalogAmount: 3000,
  currency: "usd",
  tierId: "tier-individual",
  guest: false,
  userId: ids.user,
  email: buyerEmail,
  customerId: null,
  orderId: null,
  purchasedAt: null,
  e2eRunId: null,
  createdAt: new Date(),
});
const checkout = () => ({
  id: ids.checkout,
  organization_id: ids.organization,
  product_id: ids.product,
  product_price_id: ids.price,
  product_price: {
    id: ids.price,
    product_id: ids.product,
    source: "catalog",
    amount_type: "fixed",
    price_currency: "usd",
    price_amount: 3000,
    is_archived: false,
  },
  product: { id: ids.product, is_recurring: false },
  status: "succeeded",
  amount: 3000,
  discount_amount: 500,
  net_amount: 2500,
  tax_amount: 250,
  tax_behavior: "exclusive",
  total_amount: 2750,
  currency: "usd",
  customer_id: ids.customer,
  customer_email: buyerEmail,
  external_customer_id: ids.user,
  subscription_id: null,
});
const order = () => ({
  id: ids.order,
  checkout_id: ids.checkout,
  product_id: ids.product,
  customer_id: ids.customer,
  customer: {
    id: ids.customer,
    organization_id: ids.organization,
    external_id: ids.user,
    email: buyerEmail,
  },
  status: "paid",
  paid: true,
  billing_reason: "purchase",
  subscription_id: null,
  currency: "usd",
  subtotal_amount: 3000,
  discount_amount: 500,
  net_amount: 2500,
  tax_amount: 250,
  total_amount: 2750,
  items: [{ product_price_id: ids.price, proration: false }],
  created_at: "2026-10-19T17:30:00Z",
});

let bound = saved();
let providerOrder = order();
let providerCheckout = {
  ...checkout(),
  metadata: { purchaseEmailContract: "v1" },
};
let writes = 0;
const confirmations: Record<string, unknown>[] = [];
const legacy: Record<string, unknown>[] = [];
let fail = false;
mock.module("@/services/billing/purchase-email", () => ({
  sendPurchaseConfirmation: async (input: Record<string, unknown>) => {
    assert.ok(writes > 0);
    if (fail) throw Error("send failed");
    confirmations.push(input);
  },
}));
mock.module("@/services/billing/onboarding", () => ({
  findOrCreateGuestCheckoutUser: async () => ids.user,
  sendCheckoutOnboardingEmail: async (input: Record<string, unknown>) =>
    legacy.push(input),
}));
const events = new Map<string, string>();
mock.module("@/lib/db/repositories/polar.repository", () => ({
  PolarRepository: {
    findCheckout: async () => bound,
    recordPurchase: async (input: Record<string, unknown>) => {
      writes++;
      return { ...bound, ...input };
    },
    claimEvent: async (id: string) => {
      if (events.get(id) === "completed") return { status: "completed" };
      events.set(id, "processing");
      return { status: "claimed", claimToken: id };
    },
    finishEvent: async (id: string, _token: string, failed = false) =>
      events.set(id, failed ? "failed" : "completed"),
  },
}));
mock.module("@/lib/polar/client", () => ({
  getPolar: () => ({
    orders: { get: async () => providerOrder },
    checkouts: { get: async () => providerCheckout },
  }),
}));
const { handlePolarWebhook } = await import("../../services/billing/polar");
const event = { type: "order.paid", data: { id: ids.order } };
for (const guest of [false, true]) {
  bound = {
    ...saved(),
    guest,
    userId: guest ? null : ids.user,
    email: guest ? null : buyerEmail,
  };
  providerCheckout = {
    ...providerCheckout,
    external_customer_id: guest ? (null as unknown as string) : ids.user,
  };
  await handlePolarWebhook(event, `paid-${guest}`);
  assert.equal(confirmations.at(-1)!.guest, guest);
  assert.equal(
    confirmations.at(-1)!.checkoutSessionId,
    `polar:${ids.checkout}`,
  );
  const count = confirmations.length;
  await handlePolarWebhook(event, `paid-${guest}`);
  assert.equal(confirmations.length, count);
}
const count = confirmations.length;
await handlePolarWebhook(
  { type: "order.refunded", data: { id: ids.order } },
  "refund",
).catch(() => {});
assert.equal(confirmations.length, count);
providerOrder = { ...order(), paid: false };
await assert.rejects(handlePolarWebhook(event, "unpaid"));
assert.equal(confirmations.length, count);
providerOrder = order();
providerCheckout = { ...providerCheckout, external_customer_id: ids.user };
bound = saved();
fail = true;
await assert.rejects(handlePolarWebhook(event, "retry"));
assert.equal(events.get("sandbox:retry"), "failed");
fail = false;
await handlePolarWebhook(event, "retry");
assert.equal(confirmations.at(-1)!.checkoutSessionId, `polar:${ids.checkout}`);
providerCheckout.metadata.purchaseEmailContract = "";
bound = { ...bound, guest: true, userId: null, email: null };
providerCheckout.external_customer_id = null as unknown as string;
await handlePolarWebhook(event, "legacy-guest");
assert.equal(legacy.length, 1);
console.log(
  "Polar signed-in/guest lifetime confirmed after verified durable purchase; unpaid, refund, retry and legacy boundaries passed (controlled provider/storage).",
);
