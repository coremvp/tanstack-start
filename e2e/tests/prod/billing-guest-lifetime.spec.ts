import { getStripeLifetimeOffer } from "../../../src/config/stripe-catalog";
import { fetchUserStatus } from '../../utils/auth';
import { expect, test, type Page } from '@playwright/test';
import { lifetimeTiers } from '../../../src/config/pricing.config';
import { expectLifetimePurchase } from '../../utils/billing-readers';
import { completePasswordSetup } from '../../utils/password-setup';
import { waitForCustomerOnboardingLink } from '../../utils/customer-onboarding';
import {
  expectProtectedContentAllowed,
  expectProtectedContentDenied,
} from '../../utils/protected-content';
import { demoBillingProvider, selectDemoBillingProvider } from '../../utils/demo-billing';
import { getPricingTierCheckoutButton } from '../../utils/pricing-tier';
import {
  prepareProtectedPreviewAccess,
  PROD_BASE_URL,
} from '../../utils/prod';
import {
  fillStripeTestPayment,
  getStripeCheckoutForm,
  submitStripeCheckout,
} from '../../utils/stripe-checkout';

const SELECTED_TIER = lifetimeTiers[0];

function makeGuestEmail() {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `hosted-tanstack-start-lifetime-${Date.now()}-${suffix}@coremvp.com`;
}

function makePassword() {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `CoreMVPHosted${suffix}Aa1!`;
}

function makeRunId() {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `hosted-tanstack-start-lifetime-${Date.now()}-${suffix}`;
}

async function fillStripeGuestPayment(page: Page, email: string) {
  const form = await getStripeCheckoutForm(page);
  const fillEmail = async () => {
    const emailInputs = [
      form.locator('input[name="email"], input#email').first(),
      form.getByLabel(/^Email$/).first(),
      form.locator('input[placeholder="email@example.com"]').first(),
    ];

    for (const emailInput of emailInputs) {
      if (await emailInput.isVisible({ timeout: 3000 }).catch(() => false)) {
        await emailInput.fill(email);
        return;
      }
    }

    throw new Error(
      'Stripe Checkout email field was not found for guest checkout.',
    );
  };

  await fillEmail();
  await fillStripeTestPayment(page);
  await fillEmail();
}

async function assertGuestEmailAccepted(page: Page) {
  const form = await getStripeCheckoutForm(page, 5000).catch(() => page);
  const emailRequired = form.getByText('Required').first();
  if (await emailRequired.isVisible({ timeout: 3000 }).catch(() => false)) {
    throw new Error(
      'Stripe Checkout did not accept the guest email before payment submit.',
    );
  }
}

async function resolveRecoveryCallbackUrl(recoveryLink: string) {
  const response = await fetch(recoveryLink, {
    redirect: 'manual',
  });
  const location = response.headers.get('location');

  if (!location) {
    throw new Error(
      `Recovery link did not return a redirect. HTTP ${response.status}`,
    );
  }

  const callbackUrl = new URL(location, recoveryLink);
  if (callbackUrl.hostname === 'localhost') {
    const hostedCallbackUrl = new URL('/auth/callback', PROD_BASE_URL);
    hostedCallbackUrl.hash = callbackUrl.hash;
    return hostedCallbackUrl.toString();
  }

  return callbackUrl.toString();
}

async function injectE2eRunIdIntoCheckout(page: Page, runId: string) {
  await page.route('**/api/billing/checkout', async (route) => {
    const request = route.request();
    const body = JSON.parse(request.postData() || '{}');
    await route.continue({
      headers: {
        ...request.headers(),
        'content-type': 'application/json',
      },
      postData: JSON.stringify({
        ...body,
        e2eRunId: runId,
      }),
    });
  });
}

test.describe('Hosted TanStack Start guest lifetime billing', () => {
  test.setTimeout(300000);

  test('pays first, completes account setup, and sees authenticated lifetime truth', async ({
    page,
    context,
  }) => {
    const email = makeGuestEmail();
    const password = makePassword();
    const runId = makeRunId();

    await context.clearCookies();
    await prepareProtectedPreviewAccess(page);
    await injectE2eRunIdIntoCheckout(page, runId);
    await page.goto('/pricing');
    await page.waitForLoadState('networkidle');

    const loggedOutStatus = await fetchUserStatus(page);
    expect(loggedOutStatus.body?.authenticated).toBe(false);
    await expectProtectedContentDenied(page);
    await page.goto('/pricing');
    if (demoBillingProvider && demoBillingProvider !== 'stripe') {
      throw new Error('Hosted guest lifetime proof requires Stripe.');
    }
    await selectDemoBillingProvider(page);

    const checkoutButton = await getPricingTierCheckoutButton(
      page,
      SELECTED_TIER.name,
    );
    await checkoutButton.click();

    await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });

    await fillStripeGuestPayment(page, email);
    await submitStripeCheckout(page, 'payment');
    await assertGuestEmailAccepted(page);
    await page.waitForURL(/\/checkout\/success/, { timeout: 60000 });

    const onboardingProof = await waitForCustomerOnboardingLink(email, {
      runId,
    });

    const passwordSetupUrl = await resolveRecoveryCallbackUrl(
      onboardingProof.recoveryLink,
    );
    await page.goto(passwordSetupUrl);
    await completePasswordSetup(page, password);
    await expectLifetimePurchase(page, getStripeLifetimeOffer(SELECTED_TIER.id).priceId);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/);
    await expectProtectedContentAllowed(page);
  });
});
