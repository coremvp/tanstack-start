import { expect, test } from "@playwright/test";

for (const path of ["/pricing", "/pricing/subscription"]) {
  test(`keeps payment details on ${path} unavailable until hydrated`, async ({
    page,
  }) => {
    let releaseScripts!: () => void;
    const scriptsReady = new Promise<void>((resolve) => {
      releaseScripts = resolve;
    });
    await page.route("**/*", async (route) => {
      if (route.request().resourceType() === "script") await scriptsReady;
      await route.continue();
    });

    try {
      await page.goto(path, { waitUntil: "commit" });
      const trigger = page.getByRole("button", {
        name: "Test payment details",
        exact: true,
      });
      const providers = page.getByRole("navigation", {
        name: "Payment provider",
        exact: true,
      });
      await expect(trigger).toBeDisabled();

      releaseScripts();
      await expect(trigger).toBeEnabled();
      await trigger.click();
      await expect(providers).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(providers).toBeHidden();
      await expect(trigger).toBeFocused();
      await trigger.press("Enter");
      await expect(providers).toBeVisible();
    } finally {
      releaseScripts();
    }
  });
}
