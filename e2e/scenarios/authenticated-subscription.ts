import { selectDemoBillingProvider } from "../utils/demo-billing";
import { getStripeSubscriptionOffer } from "../../src/config/stripe-catalog";
import { expect, type Page } from "@playwright/test";

import { subscriptionTiers } from "../../src/config/pricing.config";
import {
  readBillingJson,
  type SubscriptionStatusResponse,
  type UserStatusResponse,
} from "../utils/billing-readers";
import { getPricingTierCheckoutButton } from "../utils/pricing-tier";
import { completePolarSandboxPayment } from "../utils/polar-checkout";
import {
  copyProtectedMarkdown,
  expectProtectedContentAllowed,
  expectProtectedContentDenied,
  signOutAndExpectProtectedMarkdownDenied,
} from "../utils/protected-content";
import {
  fillStripeTestPayment,
  submitStripeCheckout,
} from "../utils/stripe-checkout";

const SELECTED_TIER = (() => {
  const tier = subscriptionTiers.find((tier) => tier.id === "tier-pro");
  if (!tier)
    throw new Error('Configured subscription tier "tier-pro" was not found.');
  return tier;
})();

type AuthenticatedSubscriptionScenarioOptions = {
  establishSession: (page: Page) => Promise<void>;
  page: Page;
  billingPeriod?: "monthly" | "yearly";
};

export async function runAuthenticatedSubscriptionScenario({
  establishSession,
  page,
  billingPeriod = "monthly",
}: AuthenticatedSubscriptionScenarioOptions) {
  await establishSession(page);

  const initialStatus = await readBillingJson<UserStatusResponse>(
    page,
    "/api/user/status",
  );
  expect(initialStatus.ok).toBe(true);
  expect(initialStatus.body.authenticated).toBe(true);
  expect(initialStatus.body.hasPurchase).toBe(false);
  expect(initialStatus.body.hasActiveSubscription).toBe(false);
  await expectProtectedContentDenied(page);

  await page.goto("/pricing/subscription", { waitUntil: "domcontentloaded" });
  await selectDemoBillingProvider(page);

  const monthlyTab = page.getByRole("tab", {
    name: billingPeriod === "monthly" ? "Monthly" : /Yearly/,
    exact: true,
  });
  await expect(monthlyTab).toBeVisible();
  await monthlyTab.click();

  const checkoutButton = await getPricingTierCheckoutButton(
    page,
    SELECTED_TIER.name,
  );
  await checkoutButton.click({ noWaitAfter: true });

  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
  await fillStripeTestPayment(page, "CoreMVP Subscription E2E");
  await submitStripeCheckout(page, "subscription");

  await page.waitForURL(/\/checkout\/success/, { timeout: 60000 });

  await expect
    .poll(
      async () => {
        const [userStatus, subscriptionStatus] = await Promise.all([
          readBillingJson<UserStatusResponse>(page, "/api/user/status"),
          readBillingJson<SubscriptionStatusResponse>(
            page,
            "/api/user/subscription",
          ),
        ]);

        return {
          subscriptionReader: {
            hasActiveSubscription:
              subscriptionStatus.body.hasActiveSubscription,
            ok: subscriptionStatus.ok,
            priceId: subscriptionStatus.body.data?.priceId,
            status: subscriptionStatus.body.data?.status,
          },
          userReader: {
            authenticated: userStatus.body.authenticated,
            hasActiveSubscription: userStatus.body.hasActiveSubscription,
            hasLifetimePurchase: userStatus.body.hasLifetimePurchase,
            hasPurchase: userStatus.body.hasPurchase,
            ok: userStatus.ok,
            priceId: userStatus.body.data?.subscription?.priceId,
            status: userStatus.body.data?.subscription?.status,
          },
        };
      },
      {
        intervals: [500, 1000, 2000, 3000],
        message:
          "Subscription should reach both authenticated readers with the selected price",
        timeout: 120000,
      },
    )
    .toEqual({
      subscriptionReader: {
        hasActiveSubscription: true,
        ok: true,
        priceId: getStripeSubscriptionOffer(SELECTED_TIER.id, billingPeriod)
          .priceId,
        status: "active",
      },
      userReader: {
        authenticated: true,
        hasActiveSubscription: true,
        hasLifetimePurchase: false,
        hasPurchase: true,
        ok: true,
        priceId: getStripeSubscriptionOffer(SELECTED_TIER.id, billingPeriod)
          .priceId,
        status: "active",
      },
    });

  await page.goto("/dashboard", { waitUntil: "domcontentloaded" });
  const billingLink = page.getByRole("link", { name: "Billing" });
  await expect(billingLink).toBeVisible();
  await billingLink.click();
  await expect(page).toHaveURL(/\/dashboard\/billing$/);
  await expect(
    page.getByRole("heading", { name: "Billing", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Active", { exact: true }).first()).toBeVisible({
    timeout: 10000,
  });
  await expect(
    page.getByRole("button", { name: "Manage Billing" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Manage Billing" }).click();
  await page.waitForURL(/billing\.stripe\.com/, { timeout: 30000 });
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveURL(/\/dashboard\/billing$/);
  await expectProtectedContentAllowed(page);
  await copyProtectedMarkdown(page);
  await signOutAndExpectProtectedMarkdownDenied(page);

  console.log("SUBSCRIPTION PURCHASE COMPLETED SUCCESSFULLY");
}

export async function runAuthenticatedPolarSubscriptionScenario({
  page,
  establishSession,
  billingPeriod,
}: {
  page: Page;
  establishSession: (page: Page) => Promise<void>;
  billingPeriod: "monthly" | "yearly";
}) {
  await establishSession(page);
  const before = await readBillingJson<UserStatusResponse>(
    page,
    "/api/user/status",
  );
  expect(before.body.authenticated).toBe(true);
  expect(before.body.hasPurchase).toBe(false);
  await expectProtectedContentDenied(page);
  await page.goto("/pricing/subscription", { waitUntil: "domcontentloaded" });
  await selectDemoBillingProvider(page);
  await page
    .getByRole("tab", {
      name: billingPeriod === "monthly" ? "Monthly" : /Yearly/,
    })
    .click();
  await (await getPricingTierCheckoutButton(page, SELECTED_TIER.name)).click();
  await page.waitForURL(/sandbox\.polar\.sh/, { timeout: 30000 });
  await completePolarSandboxPayment(page, undefined, {
    discountCode: process.env.POLAR_TEST_DISCOUNT_CODE?.trim() || undefined,
  });
  await page.waitForURL(/\/checkout\/success/, { timeout: 60000 });
  await expect
    .poll(
      async () => {
        const [user, subscription] = await Promise.all([
          readBillingJson<UserStatusResponse>(page, "/api/user/status"),
          readBillingJson<SubscriptionStatusResponse>(
            page,
            "/api/user/subscription",
          ),
        ]);
        return {
          userOk: user.ok,
          subscriptionOk: subscription.ok,
          hasPurchase: user.body.hasPurchase,
          hasLifetime: user.body.hasLifetimePurchase,
          userActive: user.body.hasActiveSubscription,
          readerActive: subscription.body.hasActiveSubscription,
          provider: user.body.data?.subscription?.provider,
          readerProvider: subscription.body.data?.provider,
          tier: user.body.data?.subscription?.tierId,
          period: user.body.data?.subscription?.billingPeriod,
          funded: Boolean(
            user.body.data?.subscription?.fundedFrom &&
              user.body.data.subscription.fundedThrough,
          ),
          sameSubscription:
            user.body.data?.subscription?.id === subscription.body.data?.id,
        };
      },
      {
        timeout: 60000,
        intervals: [500, 1000, 2000],
        message:
          "A paid Polar recurring order must fund both canonical readers without creating lifetime access",
      },
    )
    .toEqual({
      userOk: true,
      subscriptionOk: true,
      hasPurchase: true,
      hasLifetime: false,
      userActive: true,
      readerActive: true,
      provider: "polar",
      readerProvider: "polar",
      tier: SELECTED_TIER.id,
      period: billingPeriod,
      funded: true,
      sameSubscription: true,
    });
  await page.goto("/dashboard/billing", { waitUntil: "domcontentloaded" });
  const wrongTarget = await page.request.post("/api/billing/portal", {
    headers: { origin: new URL(page.url()).origin },
    data: { target: "polar:subscription:00000000-0000-4000-8000-000000000001" },
  });
  expect(wrongTarget.status()).toBe(400);
  await page
    .getByRole("button", { name: "Manage Billing", exact: true })
    .click();
  await page.waitForURL(/https:\/\/sandbox\.polar\.sh\/[^/]+\/portal\//, {
    timeout: 30000,
  });
  await expect(
    page.getByText(new RegExp(`^${SELECTED_TIER.name}\\b`)).first(),
  ).toBeVisible();
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expectProtectedContentAllowed(page);
  await copyProtectedMarkdown(page);
  await signOutAndExpectProtectedMarkdownDenied(page);
}
