import { expect, type Page } from "@playwright/test";

export async function getPricingTierCheckoutButton(
  page: Page,
  tierName: string,
) {
  const tierCard = page.getByRole("article").filter({
    has: page.getByRole("heading", {
      exact: true,
      name: tierName,
    }),
  });

  await expect(tierCard).toHaveCount(1);
  await expect(tierCard).toBeVisible({ timeout: 10000 });

  const checkoutButton = tierCard.getByRole("button");
  await expect(checkoutButton).toHaveCount(1);
  await expect(checkoutButton).toBeEnabled();

  return checkoutButton;
}
