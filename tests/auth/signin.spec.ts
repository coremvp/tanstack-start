import { expect } from "@playwright/test";
import { test, authCaptureOptions } from './fixtures';
import { signIn, signOut, expectSession } from '../../e2e/utils/auth';
import { signUp, cleanupAuthUsers } from './users';
import { createTestUser } from "../../e2e/utils/create-user";

test.use(authCaptureOptions);
test.afterEach(cleanupAuthUsers);

test.describe("Auth - Sign In", () => {
  for (const path of ["/signin", "/signup"]) {
    test(`submits Google OAuth from ${path}`, async ({ page }) => {
      const providers: string[] = [];
      await page.route("**/api/auth/oauth", async (route) => {
        providers.push(route.request().postDataJSON().provider);
        await route.fulfill({
          contentType: "application/json",
          json: { ok: false, redirectPath: path },
          status: 400,
        });
      });
      await page.goto(path);
      const google = page.getByRole("button", { name: /Google/ });
      await expect(google).toBeEnabled();
      await google.click();
      await expect.poll(() => providers).toEqual(["google"]);
    });
  }

  test("keeps demo account actions local and nonpersistent", async ({
    page,
  }) => {
    let authRequestCount = 0;
    page.on("request", (request) => {
      if (new URL(request.url()).pathname.startsWith("/api/auth/")) {
        authRequestCount += 1;
      }
    });

    await page.goto("/demo/dashboard/account");
    const originalName = await page.getByLabel("Name").inputValue();
    const originalEmail = await page.getByLabel("Email").inputValue();

    await page.getByLabel("Name").fill("Preview Name");
    await page.getByRole("button", { name: "Save name" }).click();
    await page.getByLabel("Email").fill("preview@example.com");
    await page.getByRole("button", { name: "Update email" }).click();

    await page.reload();
    await expect(page.getByLabel("Name")).toHaveValue(originalName);
    await expect(page.getByLabel("Email")).toHaveValue(originalEmail);
    expect(authRequestCount).toBe(0);
  });

  test("signs in from a clean browser after an anonymous status read", async ({
    browser,
  }) => {
    const userData = createTestUser();
    const signupContext = await browser.newContext();
    const signupPage = await signupContext.newPage();

    try {
      await signUp(signupPage, userData);
    } finally {
      await signupContext.close();
    }

    const signinContext = await browser.newContext();
    const page = await signinContext.newPage();

    try {
      await page.goto("/signin");
      await expectSession(page, false);
      await signIn(page, userData);
      await page.reload();
      await expectSession(page, true);
    } finally {
      await signinContext.close();
    }
  });

  test("shows error for invalid credentials", async ({ page }) => {
    await page.goto("/signin");

    await page.fill('input[id="email"]', "nonexistent@example.com");
    await page.fill('input[id="password"]', "WrongPassword123!");
    await page.click('button[type="submit"]');

    await expect(page.locator('p[role="alert"]')).toBeVisible();
    await expect(page).toHaveURL(/\/signin$/);
  });

  test("shows a safe inline failure when the auth response cannot be parsed", async ({
    page,
  }) => {
    await page.route("**/api/auth/sign-in/password", (route) =>
      route.fulfill({ body: "upstream failure", status: 502 }),
    );
    await page.goto("/signin");
    await page.fill('input[id="email"]', "reader@example.com");
    await page.fill('input[id="password"]', "Password123!");
    await page.click('button[type="submit"]');

    const alert = page.locator("form").getByRole("alert");
    await expect(alert).toBeVisible();
    await expect(alert).not.toContainText("upstream failure");
    await expect(page).toHaveURL(/\/signin$/);
  });

  test("sends password characters without trimming them", async ({ page }) => {
    const literalPassword = "  Password123!  ";
    let submittedPassword: string | undefined;

    await page.route("**/api/auth/sign-in/password", async (route) => {
      submittedPassword = route.request().postDataJSON().password;
      await route.fulfill({
        contentType: "application/json",
        json: {
          ok: false,
          redirectPath:
            "/signin?error=Sign%20in%20failed.&error_description=Controlled%20failure",
        },
        status: 400,
      });
    });
    await page.goto("/signin");
    await page.fill('input[id="email"]', "reader@example.com");
    await page.fill('input[id="password"]', literalPassword);
    await page.click('button[type="submit"]');

    await expect(page.locator('p[role="alert"]')).toHaveText(
      "Controlled failure",
    );
    expect(submittedPassword).toBe(literalPassword);
  });

  test("preserves password boundary spaces through Supabase", async ({
    page,
  }) => {
    const userData = createTestUser();
    const trimmedPassword = "Password123!";
    const literalPassword = `  ${trimmedPassword}  `;

    await signUp(page, { ...userData, password: literalPassword });
    await signOut(page);

    await page.goto("/signin");
    await page.fill('input[id="email"]', userData.email);
    await page.fill('input[id="password"]', trimmedPassword);
    await page.click('button[type="submit"]');
    await expect(page.locator('p[role="alert"]')).toBeVisible();
    await expect(page).toHaveURL(/\/signin$/);

    await page.fill('input[id="password"]', literalPassword);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/dashboard/, { timeout: 30000 });
  });

  test("redirects unauthenticated user from protected route", async ({
    page,
  }) => {
    const response = await page.request.get("/dashboard", { maxRedirects: 0 });

    expect(response.status()).toBeGreaterThanOrEqual(300);
    expect(response.status()).toBeLessThan(400);
    expect(response.headers().location).toContain("/signin");
  });
});
