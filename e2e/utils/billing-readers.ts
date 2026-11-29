import { expect, type Page } from "@playwright/test";

export type UserStatusResponse = {
  authenticated?: boolean;
  hasActiveSubscription?: boolean;
  hasLifetimePurchase?: boolean;
  hasPurchase?: boolean;
  data?: {
    email?: string;
    lifetimePurchase?: {
      provider?: string;
      tierId?: string | null;
      purchasedAt?: string | null;
    } | null;
    customer?: {
      priceId?: string | null;
    } | null;
    subscription?: {
      id?: string;
      provider?: string;
      tierId?: string | null;
      billingPeriod?: string | null;
      fundedFrom?: string | null;
      fundedThrough?: string | null;
      priceId?: string | null;
      status?: string | null;
    } | null;
    subscriptions?: {
      id: string;
      provider: string;
      eligible: boolean;
      billingPeriod: string | null;
    }[];
    managementTargets?: { id: string; provider: string }[];
  } | null;
};

export async function expectPolarLifetimePurchase(page: Page, tierId: string) {
  await expect
    .poll(
      async () => {
        const { body, ok } = await readBillingJson<UserStatusResponse>(
          page,
          "/api/user/status",
        );
        return {
          ok,
          authenticated: body.authenticated,
          hasPurchase: body.hasPurchase,
          hasLifetimePurchase: body.hasLifetimePurchase,
          provider: body.data?.lifetimePurchase?.provider,
          tierId: body.data?.lifetimePurchase?.tierId,
          persisted: Boolean(body.data?.lifetimePurchase?.purchasedAt),
        };
      },
      { timeout: 60000, intervals: [500, 1000, 2000] },
    )
    .toEqual({
      ok: true,
      authenticated: true,
      hasPurchase: true,
      hasLifetimePurchase: true,
      provider: "polar",
      tierId,
      persisted: true,
    });
}

export type SubscriptionStatusResponse = {
  hasActiveSubscription?: boolean;
  data?: {
    id?: string;
    provider?: string;
    tierId?: string | null;
    billingPeriod?: string | null;
    fundedFrom?: string | null;
    fundedThrough?: string | null;
    priceId?: string | null;
    status?: string | null;
  } | null;
};

export async function readBillingJson<T>(page: Page, path: string) {
  const response = await page.request.get(path);

  return {
    body: (await response.json()) as T,
    ok: response.ok(),
  };
}

export async function expectLifetimePurchase(page: Page, priceId: string) {
  await expect
    .poll(
      async () => {
        const { body, ok } = await readBillingJson<UserStatusResponse>(
          page,
          "/api/user/status",
        );

        return {
          authenticated: body.authenticated,
          hasActiveSubscription: body.hasActiveSubscription,
          hasLifetimePurchase: body.hasLifetimePurchase,
          hasPurchase: body.hasPurchase,
          ok,
          priceId: body.data?.customer?.priceId,
        };
      },
      {
        intervals: [500, 1000, 2000, 3000],
        message:
          "Lifetime purchase should reach the authenticated reader with the selected price",
        timeout: 60000,
      },
    )
    .toEqual({
      authenticated: true,
      hasActiveSubscription: false,
      hasLifetimePurchase: true,
      hasPurchase: true,
      ok: true,
      priceId,
    });
}
