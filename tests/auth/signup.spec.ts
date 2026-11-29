import { expect } from '@playwright/test';
import { test, authCaptureOptions } from './fixtures';
import { expectSession } from '../../e2e/utils/auth';
import { signUp, cleanupAuthUsers } from './users';
import { createTestUser } from '../../e2e/utils/create-user';

test.use(authCaptureOptions);
test.afterEach(cleanupAuthUsers);

test.describe('Auth - Sign Up', () => {
  test('creates new user with email and password', async ({ page }) => {
    const userData = createTestUser();

    await signUp(page, userData);
    await expectSession(page, true);

    // Current app redirects to pricing after successful signup
    await page.waitForURL(/\/pricing/, { timeout: 30000 });
    expect(page.url()).toContain('/pricing');
  });

  test('shows error for invalid email format', async ({ page }) => {
    await page.goto('/signup');

    const emailInput = page.locator('input[id="email"]');
    await emailInput.fill('invalid-email');
    await page.fill('input[id="password"]', 'TestPass123!');

    const confirmPassword = page.locator('input[id="confirmPassword"]');
    if (await confirmPassword.isVisible()) {
      await page.fill('input[id="confirmPassword"]', 'TestPass123!');
    }

    await page.click('button[type="submit"]');

    await expect(emailInput).toHaveJSProperty('validity.valid', false);
    expect(
      await emailInput.evaluate(
        (input: HTMLInputElement) => input.validationMessage,
      ),
    ).not.toBe('');
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('rejects a seven-character password at the form boundary', async ({
    page,
  }) => {
    await page.goto('/signup');

    await page.fill('input[id="email"]', 'test@example.com');
    const passwordInput = page.locator('input[id="password"]');
    await passwordInput.fill('1234567');

    const confirmPassword = page.locator('input[id="confirmPassword"]');
    if (await confirmPassword.isVisible()) {
      await page.fill('input[id="confirmPassword"]', '1234567');
    }

    await page.click('button[type="submit"]');

    await expect(passwordInput).toHaveJSProperty('validity.valid', false);
    expect(
      await passwordInput.evaluate(
        (input: HTMLInputElement) => input.validationMessage,
      ),
    ).not.toBe('');
    await expect(page).toHaveURL(/\/signup$/);
  });

  test('accepts an eight-character password', async ({ page }) => {
    const userData = createTestUser();

    await signUp(page, { ...userData, password: 'Abcdef1!' });

    await page.waitForURL(/\/pricing/, { timeout: 30000 });
    expect(page.url()).toContain('/pricing');
  });

  test('shows returned signup detail and sends password characters without trimming them', async ({
    page,
  }) => {
    const literalPassword = '  Password123!  ';
    let submittedPassword: string | undefined;

    await page.route('**/api/auth/sign-up', async (route) => {
      submittedPassword = route.request().postDataJSON().password;
      await route.fulfill({
        contentType: 'application/json',
        json: {
          ok: false,
          redirectPath:
            '/signup?error=Sign%20up%20failed.&error_description=Controlled%20failure',
        },
        status: 400,
      });
    });
    await page.goto('/signup');
    await page.fill('input[id="email"]', 'reader@example.com');
    await page.fill('input[id="password"]', literalPassword);
    await page.click('button[type="submit"]');

    await expect(page.locator('p[role="alert"]')).toHaveText(
      'Controlled failure',
    );
    expect(submittedPassword).toBe(literalPassword);
  });

  test('shows a safe fallback when the signup response is malformed', async ({
    page,
  }) => {
    await page.route('**/api/auth/sign-up', async (route) => {
      await route.fulfill({
        body: '<html>Upstream unavailable</html>',
        contentType: 'text/html',
        status: 502,
      });
    });
    await page.goto('/signup');
    await page.fill('input[id="email"]', 'reader@example.com');
    await page.fill('input[id="password"]', 'Password123!');
    await page.click('button[type="submit"]');

    await expect(page.locator('p[role="alert"]')).toHaveText(
      'Unable to create your account. Please try again.',
    );
    await expect(page.getByText('Upstream unavailable')).toHaveCount(0);
    await expect(page).toHaveURL(/\/signup$/);
  });
});
