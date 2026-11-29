import { describe, expect, test } from "bun:test";

import { createBillingView } from "@/components/dashboard/billing-model";
import type {
  UserBillingSubscription,
  UserStatusResponse,
} from "@/hooks/billing/use-user-status";

const periodEnd = "2026-12-16T00:00:00.000Z";

function subscription(
  overrides: Partial<UserBillingSubscription> = {},
): UserBillingSubscription {
  return {
    id: "sub_1",
    provider: "stripe",
    status: "active",
    eligible: true,
    priceId: null,
    tierId: "tier-pro",
    billingPeriod: "monthly",
    cancelAtPeriodEnd: false,
    currentPeriodStart: "2026-11-16T00:00:00.000Z",
    currentPeriodEnd: periodEnd,
    fundedFrom: null,
    fundedThrough: null,
    trialEnd: null,
    reconciliationRequired: false,
    product: null,
    managementTarget: "stripe:customer",
    ...overrides,
  };
}

function status(
  current: UserBillingSubscription | null,
  extra: Partial<NonNullable<UserStatusResponse["data"]>> = {},
  hasLifetimePurchase = false,
): UserStatusResponse {
  return {
    authenticated: true,
    hasActiveSubscription: Boolean(current?.eligible),
    hasLifetimePurchase,
    hasPurchase: Boolean(current) || hasLifetimePurchase,
    data: {
      email: "you@example.com",
      subscriptions: current ? [current] : [],
      managementTargets: [
        { id: "stripe:customer", provider: "stripe", label: "Stripe" },
      ],
      lifetimePurchase: null,
      customer: null,
      subscription: current?.eligible ? current : null,
      ...extra,
    },
  };
}

describe("billing page state", () => {
  test("an active Polar plan with no paid period says paid access is paused", () => {
    const polar = subscription({
      provider: "polar",
      eligible: false,
      managementTarget: "polar:customer",
    });
    const view = createBillingView(
      status(polar, {
        managementTargets: [
          { id: "polar:customer", provider: "polar", label: "Polar" },
        ],
      }),
    );
    expect(view.plan?.status).toBe("active");
    expect(view.plan?.hasAccess).toBe(false);
    expect(view.alert).toEqual({ kind: "noAccess", tone: "bad", date: null });
    expect(view.stateAction).toBe("fixPayment");
    expect(view.canChangePlan).toBe(false);
  });

  test("actions for a Polar plan without paid access open Polar, not another account", () => {
    const polar = subscription({
      provider: "polar",
      status: "past_due",
      eligible: false,
      managementTarget: "polar:subscription:sub_1",
    });
    const view = createBillingView(
      status(polar, {
        managementTargets: [
          { id: "stripe:customer", provider: "stripe", label: "Stripe" },
          {
            id: "polar:subscription:sub_1",
            provider: "polar",
            label: "Polar",
          },
        ],
      }),
    );
    expect(view.portalTarget).toBe("polar:subscription:sub_1");
    expect(view.portalProvider).toBe("polar");
    expect(view.stateAction).toBe("fixPayment");
  });

  test("the portal is named after the account the button opens", () => {
    const view = createBillingView(
      status(
        null,
        {
          lifetimePurchase: {
            provider: "polar",
            tierId: "tier-pro",
            purchasedAt: "2026-11-01T00:00:00.000Z",
          } as NonNullable<UserStatusResponse["data"]>["lifetimePurchase"],
        },
        true,
      ),
    );
    expect(view.plan?.provider).toBe("polar");
    expect(view.portalTarget).toBe("stripe:customer");
    expect(view.portalProvider).toBe("stripe");
  });

  test("a failed Stripe payment says access is paused and offers the payment fix", () => {
    const view = createBillingView(
      status(subscription({ status: "past_due", eligible: false })),
    );
    expect(view.plan?.hasAccess).toBe(false);
    expect(view.alert).toEqual({
      kind: "pastDueLocked",
      tone: "bad",
      date: null,
    });
    expect(view.stateAction).toBe("fixPayment");
    expect(view.cancel).toEqual({ kind: "pastDue", date: null });
    expect(view.portalTarget).toBe("stripe:customer");
  });

  test("a plan set to cancel shows when access ends and hides the cancel step", () => {
    const view = createBillingView(
      status(subscription({ cancelAtPeriodEnd: true })),
    );
    expect(view.alert).toEqual({
      kind: "cancelling",
      tone: "warn",
      date: periodEnd,
    });
    expect(view.facts[0]).toEqual({ kind: "accessUntil", date: periodEnd });
    expect(view.cancel).toBeNull();
    expect(view.plan?.hasAccess).toBe(true);
    expect(view.stateAction).toBe("resume");
    expect(view.canChangePlan).toBe(false);
  });

  test("a trial offers a payment method and a plan change", () => {
    const view = createBillingView(
      status(
        subscription({
          status: "trialing",
          trialEnd: "2026-11-30T00:00:00.000Z",
        }),
      ),
    );
    expect(view.stateAction).toBe("addCard");
    expect(view.canChangePlan).toBe(true);
    expect(view.cancel).toEqual({
      kind: "trial",
      date: "2026-11-30T00:00:00.000Z",
    });
  });

  test("a plan set to cancel never promises access the account no longer has", () => {
    const locked = createBillingView(
      status(
        subscription({
          provider: "polar",
          cancelAtPeriodEnd: true,
          eligible: false,
          fundedThrough: "2026-11-01T00:00:00.000Z",
        }),
      ),
    );
    expect(locked.alert?.kind).toBe("cancellingLocked");
    expect(locked.facts[0]?.kind).not.toBe("accessUntil");
    const undated = createBillingView(
      status(subscription({ provider: "polar", cancelAtPeriodEnd: true })),
    );
    expect(undated.alert).toEqual({
      kind: "cancellingUndated",
      tone: "warn",
      date: null,
    });
  });

  test("an ended subscription shows its period end, not an end date", () => {
    const view = createBillingView(
      status(subscription({ status: "canceled", eligible: false })),
    );
    expect(view.facts[0]).toEqual({ kind: "periodEnds", date: periodEnd });
    expect(view.stateAction).toBe("viewPlans");
    expect(view.cancel).toBeNull();
  });

  test("Polar access follows the paid-through date, not the renewal date", () => {
    const paidThrough = "2026-12-01T00:00:00.000Z";
    const target = "polar:subscription:00000000-0000-4000-8000-000000000001";
    const funded = createBillingView(
      status(
        subscription({
          provider: "polar",
          fundedThrough: paidThrough,
          managementTarget: target,
        }),
      ),
    );
    expect(funded.facts[0]).toEqual({ kind: "paidThrough", date: paidThrough });
    // The period ends December 16, but paid access ends December 1.
    expect(funded.cancel).toEqual({ kind: "stopRenewal", date: null });
    expect(funded.portalTarget).toBe(target);
    expect(
      createBillingView(status(subscription({ provider: "polar" }))).facts[0],
    ).toEqual({ kind: "pending" });
  });

  test("a lifetime purchase has no renewal, alert or cancel step", () => {
    const view = createBillingView(
      status(
        null,
        {
          lifetimePurchase: {
            provider: "polar",
            priceId: null,
            tierId: "tier-individual",
            purchasedAt: "2026-11-02T00:00:00.000Z",
          },
        },
        true,
      ),
    );
    expect(view.plan).toMatchObject({
      kind: "lifetime",
      tierId: "tier-individual",
      hasAccess: true,
    });
    expect(view.alert).toBeNull();
    expect(view.cancel).toBeNull();
    expect(view.facts.map((fact) => fact.kind)).toEqual([
      "purchased",
      "cycle",
      "provider",
    ]);
    // Credits stay listed, empty, so every plan shows the same rows.
    expect(view.features.map(({ id, value }) => [id, value])).toEqual([
      ["credits", undefined],
    ]);
  });

  test("an account without a purchase points to the plans", () => {
    const view = createBillingView(status(null, { managementTargets: [] }));
    expect(view.plan).toBeNull();
    expect(view.stateAction).toBe("viewPlans");
    expect(view.portalTarget).toBeNull();
    expect(view.cancel).toBeNull();
    expect(view.features.map(({ id, value }) => [id, value])).toEqual([
      ["credits", undefined],
    ]);
  });
});
