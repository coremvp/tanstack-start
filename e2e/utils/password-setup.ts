import { expect, type Page } from "@playwright/test";

export async function expectPasswordSetupReady(page: Page) {
  // Compare only the pathname so a failed assertion cannot print recovery tokens.
  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 30000 })
    .toMatch(/\/auth\/reset-password$/);
  await expect(page.getByLabel("New password")).toBeVisible({ timeout: 30000 });
}

export async function completePasswordSetup(page: Page, password: string) {
  await expectPasswordSetupReady(page);
  for (const label of ["New password", "Confirm password"]) {
    // Fill action titles include the value in HTML reports; Evaluate titles omit arguments.
    await page
      .getByLabel(label)
      .evaluate((element, value) => {
        const input = element as HTMLInputElement;
        const setter = Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          "value",
        )!.set!;
        setter.call(input, value);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
      }, password)
      .catch(() => {
        throw new Error("Password setup field input failed.");
      });
  }
  await page
    .getByRole("button", { name: "Save password and continue" })
    .click();
  await expect
    .poll(() => new URL(page.url()).pathname, { timeout: 60000 })
    .toMatch(/\/dashboard(?:\/|$)/);
}
