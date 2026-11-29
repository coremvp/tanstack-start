import { expectSession, signOut } from '../../utils/auth';
import { expect, test } from '@playwright/test';
import {
  establishProdUserSession,
  requireProdCredentials,
  requireProdSignupAdminEnv,
} from '../../utils/prod';

// Production sign-in uses a real account: keep no video, screenshots or traces.
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

test.describe('Production TanStack Start - Auth', () => {
  test.beforeAll(() => {
    requireProdCredentials();
    requireProdSignupAdminEnv();
  });

  test('signs in, persists session, and signs out confirmed test user', async ({
    page,
  }) => {
    await establishProdUserSession(page);

    await expectSession(page, true);
    await page.reload();
    await expectSession(page, true);

    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/(dashboard|docs)/);

    await signOut(page);
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
  });
});
