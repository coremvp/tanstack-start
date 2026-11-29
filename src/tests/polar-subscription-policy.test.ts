import { describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import type { PolarCheckout, PolarRecurringOffer } from "../lib/db/models";
import {
  decidePolarFunding,
  isPolarSubscriptionEligible,
  type PolarFundingCandidate,
} from "../services/billing/polar-subscription-policy";
import {
  polarSubscriptionSchema,
  verifyPolarFunding,
  verifyPolarSubscriptionIdentity,
} from "../services/billing/polar-subscription-evidence";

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
const now = new Date("2026-10-20T12:00:00Z");
const from = new Date("2026-10-01T12:00:00Z");
const through = new Date("2026-11-01T12:00:00Z");
const offer: PolarRecurringOffer = {
  tierId: "tier-pro",
  billingPeriod: "monthly",
  productId: ids.product,
  priceId: ids.price,
  catalogAmount: 6500,
  currency: "usd",
};
const saved = {
  checkoutId: ids.checkout,
  purpose: "subscription",
  subscriptionId: null,
  environment: "sandbox",
  organizationId: ids.organization,
  ...offer,
  guest: false,
  userId: ids.user,
  email: "buyer@example.test",
  customerId: null,
  orderId: null,
  purchasedAt: null,
  e2eRunId: null,
  createdAt: from,
} satisfies PolarCheckout;
const subscriptionInput = () => ({
  id: ids.subscription,
  checkout_id: ids.checkout,
  customer_id: ids.customer,
  product_id: ids.product,
  created_at: from.toISOString(),
  modified_at: now.toISOString(),
  status: "active",
  amount: 6500,
  currency: "usd",
  recurring_interval: "month",
  recurring_interval_count: 1,
  current_period_start: from.toISOString(),
  current_period_end: through.toISOString(),
  trial_start: null,
  trial_end: null,
  cancel_at_period_end: false,
  ends_at: null,
  ended_at: null,
  customer: {
    id: ids.customer,
    organization_id: ids.organization,
    external_id: ids.user,
  },
  product: {
    id: ids.product,
    organization_id: ids.organization,
    is_recurring: true,
    is_archived: false,
    recurring_interval: "month",
    recurring_interval_count: 1,
    name: "Pro",
    description: null,
  },
  prices: [
    {
      id: ids.price,
      product_id: ids.product,
      source: "catalog",
      amount_type: "fixed",
      price_currency: "usd",
      price_amount: 6500,
      is_archived: false,
    },
  ],
});
const subscription = () => polarSubscriptionSchema.parse(subscriptionInput());
const order = () => ({
  id: ids.order,
  subscription_id: ids.subscription,
  checkout_id: ids.checkout,
  customer_id: ids.customer,
  product_id: ids.product,
  created_at: now.toISOString(),
  billing_reason: "subscription_create",
  paid: true,
  status: "paid",
  currency: "usd",
  subtotal_amount: 6500,
  discount_amount: 0,
  net_amount: 6500,
  tax_amount: 650,
  total_amount: 7150,
  customer: { id: ids.customer, organization_id: ids.organization },
  items: [
    {
      id: ids.item,
      product_price_id: ids.price,
      proration: false,
      amount: 6500,
      tax_amount: 650,
      start_timestamp: from.toISOString(),
      end_timestamp: through.toISOString(),
    },
  ],
});
const candidate = (
  overrides: Partial<PolarFundingCandidate> = {},
): PolarFundingCandidate => ({
  from,
  through,
  orderId: ids.order,
  itemId: ids.item,
  orderCreatedAt: now,
  offer,
  ...overrides,
});
const empty = {
  fundedFrom: null,
  fundedThrough: null,
  fundingOrderId: null,
  fundingItemId: null,
};

describe("Polar effective subscription coverage", () => {
  test("requires actual funded time or an independently verified current trial and respects end caps", () => {
    const base = {
      status: "active" as const,
      fundedFrom: from,
      fundedThrough: through,
      trialStart: null,
      trialEnd: null,
      trialVerified: false,
      endsAt: null,
      endedAt: null,
    };
    expect(isPolarSubscriptionEligible(base, now)).toBe(true);
    for (const status of [
      "past_due",
      "unpaid",
      "canceled",
      "incomplete",
      "incomplete_expired",
      "paused",
    ] as const)
      expect(isPolarSubscriptionEligible({ ...base, status }, now)).toBe(false);
    expect(
      isPolarSubscriptionEligible({ ...base, fundedThrough: now }, now),
    ).toBe(false);
    expect(
      isPolarSubscriptionEligible({ ...base, fundedFrom: through }, now),
    ).toBe(false);
    expect(isPolarSubscriptionEligible({ ...base, endsAt: now }, now)).toBe(
      false,
    );
    expect(isPolarSubscriptionEligible({ ...base, endedAt: now }, now)).toBe(
      false,
    );
    const trial = {
      ...base,
      status: "trialing" as const,
      fundedFrom: null,
      fundedThrough: null,
      trialStart: from,
      trialEnd: through,
    };
    expect(isPolarSubscriptionEligible(trial, now)).toBe(false);
    expect(
      isPolarSubscriptionEligible({ ...trial, trialVerified: true }, now),
    ).toBe(true);
    expect(
      isPolarSubscriptionEligible({ ...trial, trialVerified: true }, through),
    ).toBe(false);
  });

  test("replaces both interval bounds on a later credit-funded shortening; old annual payment cannot restore it", () => {
    const annual = {
      fundedFrom: from,
      fundedThrough: new Date("2027-10-01T12:00:00Z"),
      fundingOrderId: "annual",
      fundingItemId: "annual-item",
    };
    expect(decidePolarFunding(annual, candidate({ from: now }), now)).toBe(
      "replace",
    );
    const monthly = {
      fundedFrom: now,
      fundedThrough: through,
      fundingOrderId: ids.order,
      fundingItemId: ids.item,
    };
    expect(
      decidePolarFunding(
        monthly,
        candidate({
          orderId: "annual",
          itemId: "annual-item",
          through: annual.fundedThrough,
        }),
        now,
      ),
    ).toBe("stale");
    expect(decidePolarFunding(monthly, candidate({ from: now }), now)).toBe(
      "duplicate",
    );
  });

  test("quarantines equal-start ambiguity, future starts and unpaid gaps without inventing coverage", () => {
    const current = { ...empty, fundedFrom: from, fundedThrough: through };
    expect(decidePolarFunding(current, candidate(), now)).toBe("quarantine");
    expect(
      decidePolarFunding(
        empty,
        candidate({ from: through, through: new Date("2026-12-01T12:00:00Z") }),
        now,
      ),
    ).toBe("quarantine");
    expect(
      decidePolarFunding(
        current,
        candidate({
          from: new Date("2026-11-02T12:00:00Z"),
          through: new Date("2026-12-02T12:00:00Z"),
        }),
        new Date("2026-11-03T12:00:00Z"),
      ),
    ).toBe("quarantine");
    expect(decidePolarFunding(empty, candidate(), now)).toBe("replace");
  });
});

describe("Polar recurring provider evidence", () => {
  test("accepts paid create, renewal without checkout, inclusive tax and fixed fully discounted orders", () => {
    expect(
      verifyPolarFunding(order(), subscription(), offer, saved)?.through,
    ).toEqual(through);
    expect(
      verifyPolarFunding(
        { ...order(), billing_reason: "subscription_cycle", checkout_id: null },
        subscription(),
        offer,
        saved,
      )?.from,
    ).toEqual(from);
    expect(
      verifyPolarFunding(
        { ...order(), net_amount: 5850, total_amount: 6500 },
        subscription(),
        offer,
        saved,
      )?.orderId,
    ).toBe(ids.order);
    expect(
      verifyPolarFunding(
        {
          ...order(),
          discount_amount: 6500,
          net_amount: 0,
          tax_amount: 0,
          total_amount: 0,
        },
        subscription(),
        offer,
        saved,
      )?.orderId,
    ).toBe(ids.order);
  });

  test("accepts actual replacement debit intervals even when credits make the settled invoice zero or negative", () => {
    for (const credit of [-6500, -7500]) {
      const replacement = order();
      replacement.billing_reason = "subscription_update";
      replacement.items = [
        {
          ...replacement.items[0],
          proration: true,
          start_timestamp: now.toISOString(),
        },
        {
          ...replacement.items[0],
          id: randomUUID(),
          product_price_id: randomUUID(),
          proration: true,
          amount: credit,
        },
      ];
      Object.assign(replacement, {
        subtotal_amount: 6500 + credit,
        net_amount: 6500 + credit,
        tax_amount: 0,
        total_amount: 6500 + credit,
      });
      const actual = verifyPolarFunding(
        replacement,
        subscription(),
        offer,
        saved,
      );
      expect(actual?.from).toEqual(now);
      expect(actual?.through).toEqual(through);
    }
  });

  test("separates paid zero trial orders from funded fixed offers", () => {
    const trial = order();
    Object.assign(trial, {
      subtotal_amount: 0,
      net_amount: 0,
      tax_amount: 0,
      total_amount: 0,
    });
    expect(
      verifyPolarFunding(
        {
          ...trial,
          items: [{ ...trial.items[0], product_price_id: null, amount: 0 }],
        },
        subscription(),
        offer,
        saved,
      ),
    ).toBeNull();
    expect(() =>
      verifyPolarFunding(
        { ...trial, items: [{ ...trial.items[0], amount: 0 }] },
        subscription(),
        offer,
        saved,
      ),
    ).toThrow();
  });

  test("requires an applied full discount for a zero-debit replacement with zero order-level discount", () => {
    const base = order();
    const discountId = randomUUID();
    const replacement = {
      ...base,
      billing_reason: "subscription_update",
      subtotal_amount: 0,
      net_amount: 0,
      tax_amount: 0,
      total_amount: 0,
      discount_id: discountId,
      discount: {
        id: discountId,
        organization_id: ids.organization,
        type: "percentage",
        basis_points: 10000,
      },
      items: [
        {
          ...base.items[0],
          amount: 0,
          proration: true,
          start_timestamp: now.toISOString(),
        },
      ],
    };
    expect(
      verifyPolarFunding(replacement, subscription(), offer, saved)?.from,
    ).toEqual(now);
    expect(
      verifyPolarFunding(
        {
          ...replacement,
          discount: {
            id: discountId,
            organization_id: ids.organization,
            type: "fixed",
            amount: 6500,
            currency: "usd",
            amounts: { usd: 6500 },
          },
        },
        subscription(),
        offer,
        saved,
      )?.through,
    ).toEqual(through);
    for (const mutation of [
      { discount: null },
      { discount_id: randomUUID() },
      { discount: { ...replacement.discount, organization_id: randomUUID() } },
      { discount: { ...replacement.discount, basis_points: 2500 } },
    ])
      expect(() =>
        verifyPolarFunding(
          { ...replacement, ...mutation },
          subscription(),
          offer,
          saved,
        ),
      ).toThrow();
    expect(
      verifyPolarFunding(
        {
          ...replacement,
          items: [{ ...replacement.items[0], product_price_id: null }],
        },
        subscription(),
        offer,
        saved,
      ),
    ).toBeNull();
  });

  test("rejects unpaid, foreign, malformed amount, credit-only and unapproved debit evidence", () => {
    for (const mutation of [
      { paid: false },
      { status: "pending" },
      { subscription_id: randomUUID() },
      { customer_id: randomUUID() },
      { product_id: randomUUID() },
      { checkout_id: randomUUID() },
      { currency: "eur" },
      { total_amount: 0 },
      { customer: { ...order().customer, organization_id: randomUUID() } },
      { items: [{ ...order().items[0], product_price_id: randomUUID() }] },
      {
        items: [{ ...order().items[0], amount: -6500 }],
        subtotal_amount: -6500,
        net_amount: -6500,
        tax_amount: 0,
        total_amount: -6500,
      },
    ])
      expect(() =>
        verifyPolarFunding(
          { ...order(), ...mutation },
          subscription(),
          offer,
          saved,
        ),
      ).toThrow();
  });

  test("requires the durable authenticated checkout owner; email and metadata cannot replace it", () => {
    verifyPolarSubscriptionIdentity(saved, subscription(), null, "sandbox");
    verifyPolarSubscriptionIdentity(
      { ...saved, customerId: ids.customer },
      {
        ...subscription(),
        customer: { ...subscription().customer, external_id: null },
      },
      null,
      "sandbox",
    );
    expect(() =>
      verifyPolarSubscriptionIdentity(
        saved,
        {
          ...subscription(),
          customer: { ...subscription().customer, external_id: null },
        },
        null,
        "sandbox",
      ),
    ).toThrow();
    for (const mutation of [
      { guest: true },
      { purpose: "lifetime" },
      { userId: null },
      { environment: "production" },
      { customerId: randomUUID() },
      { subscriptionId: randomUUID() },
    ])
      expect(() =>
        verifyPolarSubscriptionIdentity(
          { ...saved, ...mutation } as PolarCheckout,
          subscription(),
          null,
          "sandbox",
        ),
      ).toThrow();
    expect(() =>
      verifyPolarSubscriptionIdentity(
        saved,
        {
          ...subscription(),
          customer: { ...subscription().customer, external_id: randomUUID() },
        },
        null,
        "sandbox",
      ),
    ).toThrow();
  });
});
