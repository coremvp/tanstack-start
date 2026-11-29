import { expect, type Page } from "@playwright/test";

// Optional provider override for local tests; PAYMENT_PROVIDER stays the app default.
export const demoBillingProvider = process.env.BILLING_DEMO_PROVIDER;
if (demoBillingProvider && !["stripe", "polar"].includes(demoBillingProvider))
  throw new Error("BILLING_DEMO_PROVIDER must be stripe or polar.");

export async function selectDemoBillingProvider(page: Page) {
  if (!demoBillingProvider) return;
  const nav = page.getByRole("navigation", {
    name: "Payment provider",
    exact: true,
  });
  if (!(await nav.isVisible())) {
    await page
      .getByRole("button", { name: "Test payment details", exact: true })
      .click();
  }
  const selected = nav.getByRole("link", {
    name: demoBillingProvider === "stripe" ? "Stripe" : "Polar",
    exact: true,
  });
  await selected.click();
  await expect(selected).toHaveAttribute("aria-current", "page");
  await expect(page).toHaveURL(
    new RegExp(`[?&]provider=${demoBillingProvider}(?:&|$)`),
  );
}
