import { expect, test } from "@playwright/test";
import { expectNativePost } from "./native-submit";

for (const path of ["/signin", "/signup"]) {
  test(`keeps ${path} input unavailable until its handlers are hydrated`, async ({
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

    const submitted: unknown[] = [];
    const endpoint =
      path === "/signup" ? "/api/auth/sign-up" : "/api/auth/sign-in/password";
    await page.route(`**${endpoint}`, async (route) => {
      submitted.push(route.request().postDataJSON());
      await route.fulfill({
        status: 400,
        contentType: "application/json",
        json: { ok: false, redirectPath: path },
      });
    });
    try {
      await page.goto(path, { waitUntil: "commit" });
      await expect(page.getByLabel("Email", { exact: true })).toBeDisabled();
      await expect(page.getByLabel("Password", { exact: true })).toBeDisabled();
      await page.keyboard.press("Enter");
      expect(submitted).toEqual([]);
      expect(new URL(page.url()).pathname).toBe(path);
      releaseScripts();
      await expect(page.getByLabel("Email", { exact: true })).toBeEditable();
      await expect(page.getByLabel("Password", { exact: true })).toBeEditable();
      await page
        .getByLabel("Email", { exact: true })
        .fill("early-submit@example.com");
      await page.getByLabel("Password", { exact: true }).fill("EarlySubmit1!");
      await page.getByLabel("Password", { exact: true }).press("Enter");
      await expect
        .poll(() => submitted)
        .toEqual([
          { email: "early-submit@example.com", password: "EarlySubmit1!" },
        ]);
    } finally {
      releaseScripts();
    }
  });
}

for (const path of ["/signin", "/signup"]) {
  test(`native submit posts named credentials on ${path}`, async ({ page }) => {
    const credentials = {
      email: "native-submit@example.com",
      password: "NativeSubmit1!",
    };
    await page.goto(path);
    await page.getByLabel("Email", { exact: true }).fill(credentials.email);
    await page
      .getByLabel("Password", { exact: true })
      .fill(credentials.password);
    await expectNativePost(page, credentials);
  });
}
