import { expect } from '@playwright/test';
import { test, authCaptureOptions } from './fixtures';
import { createTestUser } from '../../e2e/utils/create-user';
import { signIn, expectSession } from '../../e2e/utils/auth';
import { signUp, cleanupAuthUsers } from './users';

test.use(authCaptureOptions);
test.afterEach(cleanupAuthUsers);

test('signs out through the account menu and denies the protected route', async ({ page }) => {
  const user = createTestUser();
  await signUp(page, user);
  await signIn(page, user);
  await page.getByRole('button', { name: `Open account menu for ${user.email}` }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
  await expectSession(page, false);
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/signin(?:[/?#]|$)/);
});
