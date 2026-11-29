import { expect, type Page } from "@playwright/test";

type PolarPaymentOptions = {
  discountCode?: string;
  cardNumber?: string;
};

// Wait as long as Polar's own sandbox tests do, including for zero-total orders.
const CONFIRMATION_INTERVAL_MS = 10_000;
let lastConfirmationAt = 0;

// Hosted form selectors and the payment-required flag follow Polar's checkout.
export async function completePolarSandboxPayment(
  page: Page,
  email?: string,
  { discountCode, cardNumber = "4242424242424242" }: PolarPaymentOptions = {},
) {
  await expect(page).toHaveURL(/https:\/\/sandbox\.polar\.sh\//);
  const emailField = page.getByRole("textbox", { name: "Email", exact: true });
  if (email && (await emailField.isEnabled())) {
    await emailField.fill(email);
    await emailField.press("Tab");
  }
  if (email) await expect(emailField).toHaveValue(email);
  else await expect(emailField).not.toHaveValue("");
  let paymentRequired = true;
  if (discountCode) {
    await page
      .getByRole("button", { name: "Add discount code", exact: true })
      .click();
    await page
      .getByPlaceholder("Discount code", { exact: true })
      .fill(discountCode);
    const discountApplied = page.waitForResponse(async (response) => {
      const url = new URL(response.url());
      if (
        url.hostname !== "sandbox-api.polar.sh" ||
        !/^\/v1\/checkouts\/client\/[^/]+$/.test(url.pathname) ||
        response.request().method() !== "PATCH" ||
        !response.ok()
      )
        return false;
      const checkout = await response.json();
      return checkout.discount?.code === discountCode;
    });
    await page.getByRole("button", { name: "Apply", exact: true }).click();
    const checkout = await (await discountApplied).json();
    expect(Number.isSafeInteger(checkout.discount_amount)).toBe(true);
    expect(checkout.discount_amount).toBeGreaterThan(0);
    expect(Number.isSafeInteger(checkout.total_amount)).toBe(true);
    expect(checkout.total_amount).toBeGreaterThanOrEqual(0);
    expect(typeof checkout.is_payment_form_required).toBe("boolean");
    paymentRequired = checkout.is_payment_form_required;
    if (!paymentRequired) {
      expect(checkout.total_amount).toBe(0);
      expect(checkout.discount_amount).toBe(checkout.amount);
    } else {
      expect(checkout.total_amount).toBeGreaterThan(0);
    }
  }
  const name = page.getByRole("textbox", {
    name: "Cardholder name",
    exact: true,
  });
  if (paymentRequired) {
    await name.fill("Sandbox Buyer");
    await name.press("Tab");
  } else await expect(name).toHaveCount(0);
  const billingCountry =
    process.env.POLAR_TEST_BILLING_COUNTRY || "United States";
  const addresses: Record<
    string,
    { line1: string; postalCode: string; city: string; state?: string }
  > = {
    "United States": {
      line1: "123 Test Street",
      postalCode: "94102",
      city: "San Francisco",
      state: "California",
    },
    "United Kingdom": {
      line1: "10 Downing Street",
      postalCode: "SW1A 1AA",
      city: "London",
    },
  };
  const address = addresses[billingCountry];
  if (!address)
    throw new Error(
      "Polar billing proof supports United States or United Kingdom test addresses.",
    );
  const street = page.getByRole("textbox", {
    name: "Street address",
    exact: true,
  });
  const country = page
    .getByRole("combobox")
    .filter({ hasText: /^(United States|United Kingdom|Country)$/ })
    .filter({ visible: true });
  let addressPersisted: Promise<unknown> | undefined;
  if (
    paymentRequired ||
    (await country.isVisible()) ||
    (await street.isVisible())
  ) {
    // The deployed hosted form exposes placeholders and visible combobox text;
    // it does not expose the source helper's autocomplete/test-id attributes.
    await expect(country).toBeVisible();
    if ((await country.innerText()) !== billingCountry) {
      const countryUpdated = page.waitForResponse(async (response) => {
        const url = new URL(response.url());
        if (
          url.hostname !== "sandbox-api.polar.sh" ||
          !/^\/v1\/checkouts\/client\/[^/]+$/.test(url.pathname) ||
          response.request().method() !== "PATCH" ||
          !response.ok()
        )
          return false;
        const update = response.request().postDataJSON();
        const checkout = await response.json();
        const countryCode = billingCountry === "United Kingdom" ? "GB" : "US";
        return (
          update.customer_billing_address?.country === countryCode &&
          checkout.customer_billing_address?.country === countryCode
        );
      });
      await Promise.all([
        countryUpdated,
        (async () => {
          await country.press("ArrowDown");
          await expect(page.getByRole("listbox")).toBeVisible();
          // Polar's Radix picker commits its highlighted option with Enter.
          await page.keyboard.type(billingCountry);
          await expect(
            page.getByRole("option", { name: billingCountry, exact: true }),
          ).toBeFocused();
          await page.keyboard.press("Enter");
          await expect(country).toHaveText(billingCountry);
        })(),
      ]);
      await expect(country).toHaveText(billingCountry);
    }
    const requireFullAddress =
      paymentRequired && billingCountry === "United States";
    if (
      billingCountry === "United States" &&
      (requireFullAddress || (await street.isVisible()))
    ) {
      // Polar saves billing edits asynchronously. Confirm only after the final
      // complete address is acknowledged, so its PATCH cannot lock the checkout.
      addressPersisted = page.waitForResponse(async (response) => {
        const url = new URL(response.url());
        if (
          url.hostname !== "sandbox-api.polar.sh" ||
          !/^\/v1\/checkouts\/client\/[^/]+$/.test(url.pathname) ||
          response.request().method() !== "PATCH" ||
          !response.ok()
        )
          return false;
        const checkout = await response.json();
        const savedAddress = checkout.customer_billing_address;
        return (
          savedAddress?.country === "US" &&
          savedAddress.line1 === address.line1 &&
          savedAddress.postal_code === address.postalCode &&
          savedAddress.city === address.city &&
          savedAddress.state === "US-CA"
        );
      });
    }
    for (const [label, value] of [
      ["Street address", address.line1],
      ["Postal code", address.postalCode],
      ["City", address.city],
    ]) {
      const field = page.getByRole("textbox", { name: label, exact: true });
      if (requireFullAddress || (await field.isVisible())) {
        await expect(field).toBeVisible();
        await field.fill(value);
        await field.press("Tab");
        await expect(field).toHaveValue(value);
      }
    }
    if (address.state) {
      const state = page
        .getByRole("combobox")
        .filter({ hasText: new RegExp(`^(State|${address.state})$`) })
        .filter({ visible: true });
      if (requireFullAddress || (await state.isVisible())) {
        await expect(state).toBeVisible();
        if ((await state.innerText()) !== address.state) {
          await state.press("ArrowDown");
          await expect(page.getByRole("listbox")).toBeVisible();
          await page.keyboard.type(address.state);
          await expect(
            page.getByRole("option", { name: address.state, exact: true }),
          ).toBeFocused();
          await page.keyboard.press("Enter");
        }
        await expect(state).toHaveText(address.state);
      }
    }
  }
  if (paymentRequired) {
    const card = page.frameLocator(
      'iframe[title="Secure payment input frame"]',
    );
    const saved = card.getByText("Saved", { exact: true });
    const number = card.locator('input[name="number"]');
    await expect(number.or(saved).first()).toBeVisible();
    if (await saved.isVisible()) {
      // Stripe's embedded Payment Element owns the returning buyer's Saved tab.
      await card.getByText("Card", { exact: true }).click();
    }
    await number.fill(cardNumber);
    await card.locator('input[name="expiry"]').fill("1240");
    await card.locator('input[name="cvc"]').fill("123");
    await card.locator('input[name="cvc"]').press("Tab");
  } else {
    await expect(
      page.locator('iframe[title="Secure payment input frame"]'),
    ).toHaveCount(0);
  }
  await addressPersisted;
  // Address updates can replace the form's earlier identity values. Settle each
  // correction before the next one so a stale update cannot clear its sibling.
  const restoreIdentityField = async (
    field: typeof emailField,
    value: string,
    property: "customer_email" | "customer_name",
  ) => {
    if ((await field.inputValue()) === value) return;
    await Promise.all([
      page.waitForResponse(async (response) => {
        const url = new URL(response.url());
        if (
          url.hostname !== "sandbox-api.polar.sh" ||
          !/^\/v1\/checkouts\/client\/[^/]+$/.test(url.pathname) ||
          response.request().method() !== "PATCH" ||
          !response.ok()
        )
          return false;
        const update = response.request().postDataJSON();
        const checkout = await response.json();
        return update[property] === value && checkout[property] === value;
      }),
      (async () => {
        await field.fill(value);
        await field.press("Tab");
      })(),
    ]);
    await expect(field).toHaveValue(value);
  };
  if (email && (await emailField.isEnabled()))
    await restoreIdentityField(emailField, email, "customer_email");
  if (paymentRequired)
    await restoreIdentityField(name, "Sandbox Buyer", "customer_name");
  if (email) await expect(emailField).toHaveValue(email);
  else await expect(emailField).not.toHaveValue("");
  if (paymentRequired) await expect(name).toHaveValue("Sandbox Buyer");
  const submit = page.locator('form button[type="submit"]');
  await expect(submit).toBeEnabled();
  const remaining = lastConfirmationAt + CONFIRMATION_INTERVAL_MS - Date.now();
  if (remaining > 0) await page.waitForTimeout(remaining);
  lastConfirmationAt = Date.now();
  await Promise.all([
    page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.hostname === "sandbox-api.polar.sh" &&
        /^\/v1\/checkouts\/client\/[^/]+\/confirm$/.test(url.pathname) &&
        response.request().method() === "POST"
      );
    }),
    submit.press("Enter"),
  ]);
}
