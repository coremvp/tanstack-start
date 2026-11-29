import { expect, type Page } from "@playwright/test";

export async function expectNativePost(
  page: Page,
  credentials: { email: string; password: string },
  expectNamedFields = true,
) {
  const path = new URL(page.url()).pathname;
  await page.route("**/*", async (route) => {
    if (route.request().isNavigationRequest()) {
      await route.fulfill({
        contentType: "text/html",
        body: "<html><body>Native submit received.</body></html>",
      });
      return;
    }
    await route.continue();
  });

  try {
    const requestPromise = page.waitForRequest(
      (request) =>
        request.isNavigationRequest() &&
        new URL(request.url()).pathname === path,
    );
    await page.locator("form").evaluate((form: HTMLFormElement) => {
      HTMLFormElement.prototype.submit.call(form);
    });
    const request = await requestPromise;
    expect(request.method()).toBe("POST");
    const url = decodeURIComponent(request.url());
    expect(url).not.toContain(credentials.email);
    expect(url).not.toContain(credentials.password);
    expect(new URL(request.url()).searchParams.has("password")).toBe(false);
    if (expectNamedFields) {
      const body = new URLSearchParams(request.postData() ?? "");
      expect(body.get("email")).toBe(credentials.email);
      expect(body.get("password")).toBe(credentials.password);
    }
    await page.waitForLoadState("domcontentloaded");
  } finally {
    await page.unroute("**/*");
  }
}
