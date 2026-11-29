import { expect, type Frame, type Locator, type Page } from "@playwright/test";

type CheckoutMode = "payment" | "subscription";
export type StripeCheckoutForm = Page | Frame;

const CARD_NUMBER = 'input[name="cardNumber"], input[aria-label="Card number"]';

// Stripe's hosted Checkout may render its form in the page or inside a nested
// frame. Every Checkout field and the submit button live in the same form.
export async function getStripeCheckoutForm(
  page: Page,
  timeout = 30000,
): Promise<StripeCheckoutForm> {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    for (const frame of page.frames()) {
      const card = frame.locator(CARD_NUMBER).first();
      if (await card.isVisible().catch(() => false)) {
        return frame === page.mainFrame() ? page : frame;
      }
    }
    await page.waitForTimeout(250);
  }
  throw new Error("Stripe Checkout card form was not found.");
}

// Older Checkout markup exposes input names; newer markup exposes labels.
function field(form: StripeCheckoutForm, selector: string, label: string) {
  return form
    .locator(selector)
    .or(form.getByLabel(label, { exact: true }))
    .first();
}

export async function fillStripeTestPayment(
  page: Page,
  billingName = "CoreMVP E2E",
  guestEmail?: string,
) {
  const form = await getStripeCheckoutForm(page);
  const email = form.locator('input[name="email"], input#email').first();
  if (guestEmail) await email.fill(guestEmail);
  await field(form, 'input[name="cardNumber"]', "Card number").fill(
    "4242424242424242",
  );
  await field(form, 'input[name="cardExpiry"]', "Expiration (MM/YY)").fill(
    "1240",
  );
  await field(form, 'input[name="cardCvc"]', "Security code").fill("123");
  await field(form, 'input[name="billingName"]', "Full name").fill(billingName);

  const countrySelect = field(
    form,
    'select[name="billingCountry"]',
    "Country or region",
  );
  if (await countrySelect.isVisible()) {
    await countrySelect.selectOption("US");
  }

  const optionalFields: Array<[string, RegExp, string]> = [
    ['input[name="billingAddressLine1"]', /^Address( line 1)?$/, "123 CoreMVP Test Ave"],
    ['input[name="billingLocality"]', /^City$/, "San Francisco"],
    ['input[name="billingPostalCode"]', /^(ZIP( code)?|Postal code)$/, "94102"],
  ];
  for (const [selector, label, value] of optionalFields) {
    const input = form.locator(selector).or(form.getByLabel(label)).first();
    if (await input.isVisible()) {
      await input.fill(value);
    }
  }

  const stateSelect = form
    .locator('select[name="billingAdministrativeArea"]')
    .or(form.getByLabel(/^State$/))
    .first();
  if (await stateSelect.isVisible()) {
    await stateSelect.selectOption("CA");
  }
  if (guestEmail) await email.fill(guestEmail);
}

// Stripe can ignore a submit click that lands right after the last field is
// filled: the button looks enabled but no confirm request is sent. Click, wait
// for Stripe's confirm request, and click once more only if none was sent.
const CONFIRM_REQUEST = /\/payment_pages\/[^/?]+\/confirm/;

async function clickUntilConfirmSent(page: Page, button: Locator) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const confirmSent = page
      .waitForRequest(
        (request) =>
          request.method() === "POST" && CONFIRM_REQUEST.test(request.url()),
        { timeout: 5000 },
      )
      .then(
        () => true,
        () => false,
      );
    await button.click();
    if (await confirmSent) return;
  }
  throw new Error("Stripe Checkout sent no payment confirmation after two clicks.");
}

export async function submitStripeCheckout(page: Page, mode: CheckoutMode) {
  const form = await getStripeCheckoutForm(page);
  if (mode === "subscription") {
    const subscribeButton = form.locator(
      'button[type="submit"]:has-text("Subscribe")',
    );
    if (
      await subscribeButton.isVisible({ timeout: 10000 }).catch(() => false)
    ) {
      await expect(subscribeButton).toBeEnabled({ timeout: 10000 });
      await clickUntilConfirmSent(page, subscribeButton);
      return;
    }
  }

  const payButton = form
    .locator('button[type="submit"]:has-text("Pay"), button:text-is("Pay")')
    .first();
  await expect(payButton).toBeEnabled({ timeout: 10000 });
  await clickUntilConfirmSent(page, payButton);
}
