import { test, authCaptureOptions } from "../../tests/auth/fixtures";
import { randomUUID } from "node:crypto";
import { getStripeLifetimeOffer } from "../../src/config/stripe-catalog";
import { expect, type Page } from "@playwright/test";

import { lifetimeTiers } from "../../src/config/pricing.config";
import {
  expectLifetimePurchase,
  expectPolarLifetimePurchase,
  readBillingJson,
  type SubscriptionStatusResponse,
  type UserStatusResponse,
} from "../utils/billing-readers";
import { completePolarSandboxPayment } from "../utils/polar-checkout";
import { waitForCustomerOnboardingLink } from "../utils/customer-onboarding";
import { completePasswordSetup } from "../utils/password-setup";
import { establishLocalBillingSession } from "../utils/local-session";
import { localDatabase } from "../utils/local-fixtures";
import { getPricingTierCheckoutButton } from "../utils/pricing-tier";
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

test.use(authCaptureOptions);

const SELECTED_TIER = lifetimeTiers[0];
import {
  demoBillingProvider,
  selectDemoBillingProvider,
} from "../utils/demo-billing";

const provider =
  demoBillingProvider || process.env.PAYMENT_PROVIDER || "stripe";
const discountCode = process.env.POLAR_TEST_DISCOUNT_CODE?.trim() || undefined;
// Recovery and portal URLs are credentials. Keep this journey out of browser artifacts.
const guestTest = test.extend({
  trace: "off",
  video: "off",
  screenshot: "off",
});

async function expectLifetimeBilling(page: Page) {
  await page.goto("/dashboard/billing", { waitUntil: "domcontentloaded" });
  await expect(
    page.getByRole("heading", { name: "Billing", exact: true }),
  ).toBeVisible();
  const portalRequest = page.waitForRequest(
    (request) =>
      request.method() === "POST" &&
      new URL(request.url()).pathname === "/api/billing/portal",
  );
  await page
    .getByRole("button", { name: "Manage Billing", exact: true })
    .click();
  const { target } = (await portalRequest).postDataJSON();
  if (provider === "polar") expect(target).toMatch(/^polar:lifetime:/);
  else expect(target).toBe("stripe:customer");
  await expect
    .poll(
      () => {
        const url = new URL(page.url());
        return { protocol: url.protocol, hostname: url.hostname };
      },
      { timeout: 30000 },
    )
    .toEqual({
      protocol: "https:",
      hostname:
        provider === "polar" ? "sandbox.polar.sh" : "billing.stripe.com",
    });
  await page.goBack({ waitUntil: "domcontentloaded" });
  await expect
    .poll(() => {
      const url = new URL(page.url());
      return (
        /\/dashboard\/billing$/.test(url.pathname) && !url.search && !url.hash
      );
    })
    .toBe(true);
}

test.describe("TanStack Start Template - Lifetime Purchase (One-time)", () => {
  test.setTimeout(180000);

  test("complete signup and lifetime checkout flow", async ({ page }) => {
    await establishLocalBillingSession(page, "lifetime");
    await expectProtectedContentDenied(page);

    await page.goto("/pricing", { waitUntil: "domcontentloaded" });
    await selectDemoBillingProvider(page);
    const checkoutButton = await getPricingTierCheckoutButton(
      page,
      SELECTED_TIER.name,
    );
    await checkoutButton.click();

    if (provider === "polar") {
      await page.waitForURL(/sandbox\.polar\.sh/, { timeout: 30000 });
      await completePolarSandboxPayment(page, undefined, { discountCode });
    } else {
      await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
      await fillStripeTestPayment(page, "CoreMVP Lifetime E2E");
      await submitStripeCheckout(page, "payment");
    }

    await page.waitForURL(/\/checkout\/success/, { timeout: 60000 });

    if (provider === "polar")
      await expectPolarLifetimePurchase(page, SELECTED_TIER.id);
    else
      await expectLifetimePurchase(
        page,
        getStripeLifetimeOffer(SELECTED_TIER.id).priceId,
      );
    await expectLifetimeBilling(page);
    await expectProtectedContentAllowed(page);
    await copyProtectedMarkdown(page);
    await signOutAndExpectProtectedMarkdownDenied(page);
  });

  test.describe("Guest lifetime access", () => {
    guestTest(
      "guest payment reaches password setup and persisted lifetime access",
      async ({ page, baseURL }) => {
        const captureToken = process.env.TEST_EMAIL_CAPTURE_TOKEN;
        if (
          process.env.EMAIL_DELIVERY_MODE !== "real" &&
          (!captureToken || process.env.EMAIL_DELIVERY_MODE !== "test_capture")
        )
          throw new Error(
            "Guest lifetime proof requires real inbox delivery or protected test capture.",
          );
        const runId = `${provider}-lifetime-${randomUUID()}`;
        let email = `${runId}@example.test`;
        if (
          provider === "polar" ||
          process.env.EMAIL_DELIVERY_MODE === "real"
        ) {
          const mailbox =
            process.env.BILLING_TEST_EMAIL || process.env.POLAR_TEST_EMAIL;
          if (!mailbox)
            throw new Error("Polar guest proof requires POLAR_TEST_EMAIL.");
          const [local, domain] = mailbox.split("@");
          email = `${local.split("+")[0]}+${runId}@${domain}`;
        }
        const createdCheckoutIds: string[] = [];
        const initial = await readBillingJson<UserStatusResponse>(
          page,
          "/api/user/status",
        );
        expect(initial.ok).toBe(true);
        expect(initial.body.authenticated).toBe(false);
        await expectProtectedContentDenied(page);
        await page.route("**/api/billing/checkout", async (route) => {
          const body = route.request().postDataJSON();
          const response = await route.fetch({
            postData: JSON.stringify({ ...body, e2eRunId: runId }),
          });
          const result = await response.json();
          if (response.ok()) createdCheckoutIds.push(result.sessionId);
          await route.fulfill({ response });
        });
        await page.goto("/pricing");
        await selectDemoBillingProvider(page);
        const checkoutButton = await getPricingTierCheckoutButton(
          page,
          SELECTED_TIER.name,
        );
        await checkoutButton.click();
        await expect
          .poll(() => new URL(page.url()).hostname, { timeout: 30000 })
          .toBe(
            provider === "polar" ? "sandbox.polar.sh" : "checkout.stripe.com",
          );
        const initialCheckoutId = createdCheckoutIds[0];
        expect(initialCheckoutId).toBeTruthy();
        if (provider === "polar")
          await completePolarSandboxPayment(page, email, { discountCode });
        else {
          await fillStripeTestPayment(
            page,
            "CoreMVP Guest Lifetime E2E",
            email,
          );
          await submitStripeCheckout(page, "payment");
        }
        await expect
          .poll(() => new URL(page.url()).pathname, { timeout: 60000 })
          .toMatch(/\/checkout\/success/);
        let setupLink: string | undefined;
        if (process.env.EMAIL_DELIVERY_MODE === "real") {
          setupLink = (await waitForCustomerOnboardingLink(email, { runId }))
            .recoveryLink;
        } else {
          await expect
            .poll(
              async () => {
                if (!baseURL)
                  throw new Error(
                    "Guest onboarding capture requires a configured app baseURL.",
                  );
                const endpoint = new URL(
                  "/api/testing/email-captures/onboarding",
                  baseURL,
                );
                endpoint.searchParams.set("email", email);
                endpoint.searchParams.set("e2eRunId", runId);
                // Node fetch keeps the bearer and raw recovery link out of Playwright reports.
                const response = await fetch(endpoint, {
                  headers: { authorization: `Bearer ${captureToken}` },
                  signal: AbortSignal.timeout(5000),
                }).catch(() => {
                  throw new Error(
                    "Protected onboarding capture request failed.",
                  );
                });
                if (response.status === 404) return false;
                if (!response.ok)
                  throw new Error(
                    `Protected onboarding capture returned HTTP ${response.status}.`,
                  );
                const { data } = await response.json().catch(() => {
                  throw new Error(
                    "Protected onboarding capture response was invalid.",
                  );
                });
                if (
                  data?.email !== email.toLowerCase() ||
                  data.runId !== runId ||
                  data.checkoutSessionId !==
                    (provider === "polar"
                      ? `polar:${initialCheckoutId}`
                      : initialCheckoutId)
                )
                  return false;
                setupLink =
                  typeof data.passwordSetupLink === "string"
                    ? data.passwordSetupLink
                    : undefined;
                return Boolean(setupLink);
              },
              { timeout: 60000 },
            )
            .toBe(true);
        }
        if (!setupLink) throw new Error("Guest onboarding was not persisted.");
        // Navigate to the unmodified Supabase URL without putting it in a goto action title.
        await page
          .evaluate((url) => {
            window.location.assign(url);
          }, setupLink)
          .catch(() => {
            throw new Error("Supabase password setup navigation failed.");
          });
        await completePasswordSetup(page, `LifetimeGuest${randomUUID()}Aa1!`);
        if (provider === "polar")
          await expectPolarLifetimePurchase(page, SELECTED_TIER.id);
        else
          await expectLifetimePurchase(
            page,
            getStripeLifetimeOffer(SELECTED_TIER.id).priceId,
          );
        const owned = await readBillingJson<UserStatusResponse>(
          page,
          "/api/user/status",
        );
        expect(owned.ok).toBe(true);
        expect(owned.body.data?.email?.toLowerCase()).toBe(email.toLowerCase());
        expect(owned.body.data?.lifetimePurchase?.provider).toBe(provider);
        const subscription = await readBillingJson<SubscriptionStatusResponse>(
          page,
          "/api/user/subscription",
        );
        expect(subscription.ok).toBe(true);
        expect(subscription.body.hasActiveSubscription).toBe(false);
        expect(subscription.body.data).toBeNull();
        await expectLifetimeBilling(page);
        await expectProtectedContentAllowed(page);
        await copyProtectedMarkdown(page);
        if (provider === "polar") {
          // A guest customer can retain a null external_id after account setup.
          // A later signed-in lifetime checkout must reuse the durable owner.
          const returningTier = lifetimeTiers[1];
          await page.goto("/pricing", { waitUntil: "domcontentloaded" });
          await selectDemoBillingProvider(page);
          await (
            await getPricingTierCheckoutButton(page, returningTier.name)
          ).click();
          await page.waitForURL(/sandbox\.polar\.sh/, { timeout: 30000 });
          const returningCheckoutId = createdCheckoutIds[1];
          expect(returningCheckoutId).toBeTruthy();
          await completePolarSandboxPayment(page, email, { discountCode });
          await page.waitForURL(/\/checkout\/success/, { timeout: 60000 });
          const sql = localDatabase();
          try {
            await expect
              .poll(
                async () => {
                  const rows =
                    await sql`select checkout_id, tier_id, customer_id, user_id, order_id, purchased_at, guest from public.polar_checkouts where checkout_id in (${initialCheckoutId}, ${returningCheckoutId})`;
                  const initial = rows.find(
                    (row) => row.checkout_id === initialCheckoutId,
                  );
                  const returning = rows.find(
                    (row) => row.checkout_id === returningCheckoutId,
                  );
                  return (
                    rows.length === 2 &&
                    rows.every((row) =>
                      Boolean(row.order_id && row.purchased_at),
                    ) &&
                    initial?.guest === true &&
                    returning?.guest === false &&
                    initial.tier_id === SELECTED_TIER.id &&
                    returning.tier_id === returningTier.id &&
                    initial.customer_id === returning.customer_id &&
                    initial.user_id === returning.user_id &&
                    initial.order_id !== returning.order_id
                  );
                },
                {
                  timeout: 60000,
                  message:
                    "Both selected lifetime tiers must fulfill distinct paid orders for the same durable user/customer",
                },
              )
              .toBe(true);
            console.log(
              JSON.stringify({
                proof: "prior-guest-to-signed-in-lifetime",
                initialCheckoutId,
                returningCheckoutId,
                initialTierId: SELECTED_TIER.id,
                returningTierId: returningTier.id,
                fulfilledSameOwner: true,
              }),
            );
          } finally {
            await sql.end({ timeout: 2 });
          }
          await expectProtectedContentAllowed(page);
          await copyProtectedMarkdown(page);
        }
        await signOutAndExpectProtectedMarkdownDenied(page);
        console.log(
          JSON.stringify({
            proof: "guest-lifetime-access",
            provider,
            runId,
            checkoutId: initialCheckoutId,
            captureCorrelated: true,
            passwordSetup: true,
            lifetimeReader: true,
            subscriptionReaderDenied: true,
            ownedPortal: true,
            protectedHtmlAndMarkdown: true,
            signoutDenied: true,
          }),
        );
      },
    );
  });
});
