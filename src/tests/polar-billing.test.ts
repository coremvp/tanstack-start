import { beforeEach, describe, expect, mock, test } from "bun:test";
import { createHmac } from "node:crypto";

import type { PolarCheckout } from "../lib/db/models/polar";
import { verifyPolarPurchase } from "../services/billing/polar-evidence";

mock.module("@tanstack/react-start/server-only", () => ({}));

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

describe("Polar paid purchase evidence", () => {
  test("allows a returning guest customer only through a prior durable owned customer binding", () => {
    const retainedOrder = {
      ...order(),
      customer: { ...order().customer, external_id: null },
    };
    const retainedCheckout = { ...checkout(), external_customer_id: null };
    expect(
      verifyPolarPurchase(
        { ...saved(), customerId: ids.customer },
        retainedOrder,
        retainedCheckout,
        "sandbox",
      ).order.id,
    ).toBe(ids.order);
    expect(() =>
      verifyPolarPurchase(saved(), retainedOrder, retainedCheckout, "sandbox"),
    ).toThrow();
    expect(() =>
      verifyPolarPurchase(
        { ...saved(), customerId: ids.customer },
        {
          ...retainedOrder,
          customer: { ...retainedOrder.customer, external_id: ids.checkout },
        },
        retainedCheckout,
        "sandbox",
      ),
    ).toThrow();
    expect(() =>
      verifyPolarPurchase(
        { ...saved(), purpose: "subscription", billingPeriod: "monthly" },
        order(),
        checkout(),
        "sandbox",
      ),
    ).toThrow();
  });
  test("accepts exclusive tax, inclusive tax and an approved fully discounted fixed offer", () => {
    expect(
      verifyPolarPurchase(saved(), order(), checkout(), "sandbox").order.id,
    ).toBe(ids.order);
    const inclusive = {
      ...checkout(),
      tax_behavior: "inclusive",
      net_amount: 2250,
      total_amount: 2500,
    };
    const inclusiveOrder = { ...order(), net_amount: 2250, total_amount: 2500 };
    expect(
      verifyPolarPurchase(saved(), inclusiveOrder, inclusive, "sandbox").order
        .id,
    ).toBe(ids.order);
    const freeCheckout = {
      ...checkout(),
      tax_behavior: null,
      discount_amount: 3000,
      net_amount: 0,
      tax_amount: 0,
      total_amount: 0,
    };
    const freeOrder = {
      ...order(),
      discount_amount: 3000,
      net_amount: 0,
      tax_amount: 0,
      total_amount: 0,
    };
    expect(
      verifyPolarPurchase(saved(), freeOrder, freeCheckout, "sandbox").order
        .paid,
    ).toBe(true);
  });

  test("retains historical paid eligibility after partial or full refunds", () => {
    for (const status of ["partially_refunded", "refunded"] as const) {
      expect(
        verifyPolarPurchase(
          saved(),
          { ...order(), status },
          checkout(),
          "sandbox",
        ).order.status,
      ).toBe(status);
    }
  });

  test("rejects unpaid, recurring, unknown, wrong buyer, offer, price, organization, currency and amounts", () => {
    const wrongId = ids.checkout;
    const mutations = [
      { paid: false },
      { status: "pending" },
      { billing_reason: "subscription_create" },
      { subscription_id: wrongId },
      { checkout_id: wrongId.replace("1111", "1112") },
      { product_id: wrongId },
      { currency: "eur" },
      { total_amount: 3000 },
      { customer_id: wrongId },
      { items: [{ product_price_id: wrongId, proration: false }] },
      { customer: { ...order().customer, email: "other@example.com" } },
      { customer: { ...order().customer, external_id: wrongId } },
      { customer: { ...order().customer, organization_id: wrongId } },
      { net_amount: -1 },
      { items: [] },
      { created_at: "invalid" },
    ];
    for (const mutation of mutations) {
      expect(() =>
        verifyPolarPurchase(
          saved(),
          { ...order(), ...mutation },
          checkout(),
          "sandbox",
        ),
      ).toThrow();
    }
    for (const mutation of [
      { status: "confirmed" },
      { amount: 1 },
      { product_price_id: wrongId },
      { product_price: { ...checkout().product_price, source: "ad_hoc" } },
      { product: { id: ids.product, is_recurring: true } },
      { external_customer_id: wrongId },
      { discount_amount: 1 },
      { tax_amount: null },
    ])
      expect(() =>
        verifyPolarPurchase(
          saved(),
          order(),
          { ...checkout(), ...mutation },
          "sandbox",
        ),
      ).toThrow();
    expect(() =>
      verifyPolarPurchase(saved(), order(), checkout(), "production"),
    ).toThrow();
    expect(() =>
      verifyPolarPurchase(
        { ...saved(), orderId: wrongId },
        order(),
        checkout(),
        "sandbox",
      ),
    ).toThrow();
  });

  test("guest binding uses agreeing provider buyer email and does not trust metadata user IDs", () => {
    const guest = { ...saved(), guest: true, userId: null, email: null };
    const guestCheckout = {
      ...checkout(),
      external_customer_id: null,
      metadata: { userId: ids.checkout },
    };
    expect(
      verifyPolarPurchase(guest, order(), guestCheckout, "sandbox").order
        .customer.email,
    ).toBe(buyerEmail);
    expect(() =>
      verifyPolarPurchase(
        guest,
        order(),
        { ...guestCheckout, customer_email: "other@example.com" },
        "sandbox",
      ),
    ).toThrow();
  });
});

const findCheckout = mock(async () => saved());
const recordPurchase = mock(
  async (input: { orderId: string; userId: string }) => ({
    ...saved(),
    ...input,
    purchasedAt: new Date(),
  }),
);
const claimEvent = mock(
  async () =>
    ({ status: "claimed", claimToken: ids.user }) as {
      status: string;
      claimToken?: string;
    },
);
const finishEvent = mock(async () => {});
const getOrder = mock(async () => order());
const getCheckout = mock(async () => checkout());
mock.module("@/lib/db/repositories/polar.repository", () => ({
  PolarRepository: { findCheckout, recordPurchase, claimEvent, finishEvent },
}));
mock.module("@/lib/polar/client", () => ({
  getPolar: () => ({
    orders: { get: getOrder },
    checkouts: { get: getCheckout },
  }),
}));

beforeEach(() => {
  process.env.POLAR_ENVIRONMENT = "sandbox";
  for (const fn of [
    findCheckout,
    recordPurchase,
    claimEvent,
    finishEvent,
    getOrder,
    getCheckout,
  ])
    fn.mockClear();
  claimEvent.mockImplementation(async () => ({
    status: "claimed",
    claimToken: ids.user,
  }));
  getOrder.mockImplementation(async () => order());
});

test("Polar fulfillment persists paid evidence with the bound user and respects delivery completion", async () => {
  const { handlePolarWebhook } = await import("../services/billing/polar");
  const result = await handlePolarWebhook(
    { type: "order.paid", data: { id: ids.order } },
    "delivery-paid",
  );
  expect(result.status).toBe(200);
  expect(recordPurchase.mock.calls[0]?.[0]).toMatchObject({
    userId: ids.user,
    orderId: ids.order,
    customerId: ids.customer,
  });
  claimEvent.mockImplementation(async () => ({ status: "completed" }));
  await handlePolarWebhook(
    { type: "order.paid", data: { id: ids.order } },
    "delivery-paid",
  );
  expect(recordPurchase).toHaveBeenCalledTimes(1);
  expect(getOrder).toHaveBeenCalledTimes(1);
});

test("refund notifications do not create or remove access; unpaid failures leave a retryable claim", async () => {
  const { handlePolarWebhook } = await import("../services/billing/polar");
  for (const status of ["refunded", "partially_refunded"]) {
    getOrder.mockImplementation(async () => ({ ...order(), status }));
    const result = await handlePolarWebhook(
      { type: "order.refunded", data: { id: ids.order } },
      `refund-${status}`,
    );
    expect(result.body).toMatchObject({ access: "unchanged", refund: status });
  }
  expect(recordPurchase).not.toHaveBeenCalled();
  getOrder.mockImplementation(async () => ({ ...order(), paid: false }));
  await expect(
    handlePolarWebhook(
      { type: "order.paid", data: { id: ids.order } },
      "unpaid",
    ),
  ).rejects.toThrow();
  expect(finishEvent).toHaveBeenLastCalledWith(
    "sandbox:unpaid",
    ids.user,
    true,
    "purchase_verification",
  );
});

test("failed fulfillment records its bounded processing stage without provider error details", async () => {
  const { handlePolarWebhook } = await import("../services/billing/polar");
  const failures = [
    [getOrder, "provider_order_read"],
    [getCheckout, "provider_checkout_read"],
    [recordPurchase, "purchase_write"],
  ] as const;
  for (const [operation, stage] of failures) {
    operation.mockRejectedValueOnce(new Error("private provider diagnostic"));
    await expect(
      handlePolarWebhook(
        { type: "order.paid", data: { id: ids.order } },
        `failed-${stage}`,
      ),
    ).rejects.toThrow();
    expect(finishEvent).toHaveBeenLastCalledWith(
      `sandbox:failed-${stage}`,
      ids.user,
      true,
      stage,
    );
  }
});

test("concurrent claim and unsupported events cause no purchase or provider call", async () => {
  const { handlePolarWebhook } = await import("../services/billing/polar");
  claimEvent.mockImplementation(async () => ({ status: "processing" }));
  expect(
    (
      await handlePolarWebhook(
        { type: "order.paid", data: { id: ids.order } },
        "busy",
      )
    ).status,
  ).toBe(409);
  expect(
    (
      await handlePolarWebhook(
        { type: "order.created", data: { id: ids.order } },
        "created",
      )
    ).body.ignored,
  ).toBe(true);
  expect(getOrder).not.toHaveBeenCalled();
  expect(recordPurchase).not.toHaveBeenCalled();
});

test("real Polar SDK signature verification protects raw Hono ingress before side effects", async () => {
  const { webhookRoutes } = await import("../api/routes/webhooks");
  const key = Buffer.alloc(32, 17);
  process.env.POLAR_WEBHOOK_SECRET = `whsec_${key.toString("base64")}`;
  const body = JSON.stringify({
    type: "order.paid",
    timestamp: new Date().toISOString(),
    data: { id: ids.order },
  });
  const headers = (
    payload: string,
    timestamp = Math.floor(Date.now() / 1000).toString(),
  ) => ({
    "content-type": "application/json",
    "webhook-id": "signed-paid",
    "webhook-timestamp": timestamp,
    "webhook-signature": `v1,${createHmac("sha256", key).update(`signed-paid.${timestamp}.${payload}`).digest("base64")}`,
  });
  for (const input of [
    { body, headers: {} },
    { body: body + " ", headers: headers(body) },
    { body, headers: headers(body, "1") },
  ])
    expect(
      (await webhookRoutes.request("/polar", { method: "POST", ...input }))
        .status,
    ).toBe(403);
  expect(recordPurchase).not.toHaveBeenCalled();
  const response = await webhookRoutes.request("/polar", {
    method: "POST",
    body,
    headers: headers(body),
  });
  expect(response.status).toBe(200);
  expect(recordPurchase).toHaveBeenCalledTimes(1);
});
