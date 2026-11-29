import { test, authCaptureOptions } from "../../tests/auth/fixtures";
import { expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signUp, expectSession } from "../utils/auth";
import { createTestUser } from "../utils/create-user";
import {
  demoBillingProvider,
  selectDemoBillingProvider,
} from "../utils/demo-billing";
import { getPricingTierCheckoutButton } from "../utils/pricing-tier";
import { completePolarSandboxPayment } from "../utils/polar-checkout";
import {
  fillStripeTestPayment,
  submitStripeCheckout,
} from "../utils/stripe-checkout";
import { waitForCustomerOnboardingLink } from "../utils/customer-onboarding";
import { completePasswordSetup } from "../utils/password-setup";
import {
  expectProtectedContentAllowed,
  signOutAndExpectProtectedMarkdownDenied,
} from "../utils/protected-content";
import { assertLocalRuntime, localDatabase } from "../utils/local-fixtures";
test.use(authCaptureOptions);

const emailTest = test.extend({
  trace: "off",
  video: "off",
  screenshot: "off",
});
emailTest.beforeEach(async ({ request }) => {
  await assertLocalRuntime(request);
});

const provider =
  demoBillingProvider || process.env.PAYMENT_PROVIDER || "stripe";
for (const scenario of [
  "signed-in-lifetime",
  "guest-lifetime",
  "subscription",
] as const) {
  emailTest(
    `real ${scenario} purchase sends one confirmation and grants access`,
    async ({ page }) => {
      if (process.env.EMAIL_DELIVERY_MODE !== "real")
        throw Error(
          "Purchase-email proof requires real delivery and a controlled BILLING_TEST_EMAIL inbox.",
        );
      const subscription = scenario === "subscription";
      const guest = scenario === "guest-lifetime";
      const buyer = createTestUser(subscription ? "subscription" : "lifetime");
      const runId = `purchase-email-${randomUUID()}`;
      if (!guest) {
        await signUp(page, buyer);
        await expectSession(page, true);
      }
      await page.goto(subscription ? "/pricing/subscription" : "/pricing");
      await selectDemoBillingProvider(page);
      if (subscription)
        await page.getByRole("tab", { name: "Monthly", exact: true }).click();
      let sessionId: string | undefined;
      await page.route("**/api/billing/checkout", async (route) => {
        const response = await route.fetch();
        const body = await response.json();
        if (response.ok()) sessionId = body.sessionId;
        await route.fulfill({ response });
      });
      await (
        await getPricingTierCheckoutButton(
          page,
          subscription ? "Pro" : "Individual",
        )
      ).click();
      await page.waitForURL(
        provider === "polar" ? /sandbox\.polar\.sh/ : /checkout\.stripe\.com/,
      );
      if (provider === "polar")
        await completePolarSandboxPayment(page, buyer.email);
      else {
        await fillStripeTestPayment(
          page,
          "Test Buyer",
          guest ? buyer.email : undefined,
        );
        await submitStripeCheckout(
          page,
          subscription ? "subscription" : "payment",
        );
      }
      await page.waitForURL(/\/checkout\/success/);
      if (!sessionId)
        throw Error("Checkout response did not contain its server session ID.");
      const key = provider === "polar" ? `polar:${sessionId}` : sessionId;
      const sql = localDatabase();
      let providerMessageId: string | undefined;
      try {
        await expect
          .poll(
            async () => {
              const rows =
                await sql`select status,provider_message_id,delivery_mode,email from onboarding_email_deliveries where checkout_session_id=${key}`;
              if (rows[0]?.status !== "sent") return false;
              expect(rows[0].delivery_mode).toBe("real");
              expect(rows[0].email).toBe(buyer.email);
              providerMessageId = rows[0].provider_message_id;
              return Boolean(providerMessageId);
            },
            { timeout: 60000 },
          )
          .toBe(true);
        const count =
          await sql`select count(*)::int as count from onboarding_email_deliveries where checkout_session_id=${key}`;
        expect(count[0].count).toBe(1);
      } finally {
        await sql.end({ timeout: 2 });
      }
      console.log(
        JSON.stringify({
          proof: "real-purchase-email",
          provider,
          scenario,
          runId,
          checkoutId: sessionId,
          providerMessageId,
          buyerEmail: buyer.email,
          deliveryMode: "real",
          durableSent: true,
        }),
      );
      if (guest) {
        const { recoveryLink } = await waitForCustomerOnboardingLink(
          buyer.email,
          { runId },
        );
        await page
          .evaluate((url) => window.location.assign(url), recoveryLink)
          .catch(() => {
            throw Error("Received password-setup navigation failed.");
          });
        await completePasswordSetup(page, buyer.password);
      }
      await expectProtectedContentAllowed(page);
      await signOutAndExpectProtectedMarkdownDenied(page);
    },
  );
}
