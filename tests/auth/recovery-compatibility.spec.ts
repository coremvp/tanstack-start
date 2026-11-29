import { expect } from '@playwright/test';
import { expectNativePost } from './native-submit';
import { test, authCaptureOptions } from './fixtures';
import { createClient } from '@supabase/supabase-js';
import { localUrl, localSupabase, createConfirmedLocalUser } from '../../e2e/utils/local-fixtures';
import { prepareAuthUser, registerAuthUser, cleanupAuthUsers } from './users';

import {
  completePasswordSetup,
  expectPasswordSetupReady,
} from '../../e2e/utils/password-setup';

test.use(authCaptureOptions);
test.afterEach(cleanupAuthUsers);

test.describe('Auth - Recovery Compatibility', () => {
  test('withholds credential controls before recovery JavaScript runs', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      const page = await context.newPage();
      await page.goto(new URL('/auth/reset-password', process.env.TEST_BASE_URL || 'http://localhost:3000').toString());
      await expect(page.locator('form')).toHaveCount(0);
      await expect(page.locator('input[type="password"]')).toHaveCount(0);
    } finally {
      await context.close();
    }
  });

  test('completes an issued legacy recovery link against local Supabase', async ({
    page,
  }) => {
    const admin = localSupabase();
    const email = `recovery-${Date.now()}@example.com`;
    await prepareAuthUser(email, 'provider');
    const user = await createConfirmedLocalUser(email, 'OldPass1!');
    registerAuthUser(user.id, email);

    const { data, error } = await admin.auth.admin.generateLink({
      email,
      options: {
        redirectTo: new URL(
          '/auth/callback',
          process.env.TEST_BASE_URL || 'http://localhost:3000',
        ).toString(),
      },
      type: 'recovery',
    });

    if (error || !data.properties?.action_link) {
      throw error ?? new Error('Local recovery link was not generated.');
    }

    await page.goto(data.properties.action_link);
    await expectPasswordSetupReady(page);
    await expect(page.getByLabel('Email')).toHaveValue(email);
    const recoveryUrl = page.url();
    await page.getByLabel('New password').fill('NewP1ss!');
    await page.getByLabel('Confirm password').fill('NewP1ss!');
    await expectNativePost(page, { email, password: 'NewP1ss!' }, false);
    await page.goto(recoveryUrl);
    await expectPasswordSetupReady(page);
    const passwordInput = page.getByLabel('New password');
    await passwordInput.fill('1234567');
    await page.getByLabel('Confirm password').fill('1234567');
    await page
      .getByRole('button', { name: 'Save password and continue' })
      .click();
    await expect(passwordInput).toHaveJSProperty('validity.valid', false);

    await completePasswordSetup(page, 'NewP1ss!');
    await page.reload();
    await expect(page).toHaveURL(/\/dashboard/);
  });

  test('enforces the eight-character minimum at the local provider boundary', async () => {
    const supabaseUrl = localUrl('NEXT_PUBLIC_SUPABASE_URL');
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (!publishableKey) throw new Error('Local E2E requires a publishable key.');
    const client = createClient(supabaseUrl, publishableKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const sevenEmail = `seven-${Date.now()}@example.com`;
    const eightEmail = `eight-${Date.now()}@example.com`;
    await prepareAuthUser(sevenEmail, 'provider');

    const seven = await client.auth.signUp({
      email: sevenEmail,
      password: '1234567',
    });
    if (seven.data.user) registerAuthUser(seven.data.user.id, sevenEmail);
    expect(seven.error).not.toBeNull();
    expect(seven.data.user).toBeNull();

    await prepareAuthUser(eightEmail, 'provider');
    const eight = await client.auth.signUp({
      email: eightEmail,
      password: 'NewP1ss!',
    });
    if (eight.data.user) registerAuthUser(eight.data.user.id, eightEmail);

    expect(eight.error).toBeNull();
    expect(eight.data.user).not.toBeNull();
  });

  test('preserves an issued recovery fragment across the callback route move', async ({
    page,
  }) => {
    const fragment =
      '#access_token=invalid-test-token&refresh_token=invalid-test-refresh&type=recovery&email=reader%40example.com';

    await page.goto(`/auth/callback${fragment}`);

    await expect(page).toHaveURL(
      new RegExp(
        `/auth/reset-password${fragment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`,
      ),
    );
    await expect(
      page.getByRole('heading', { name: 'Set your password' }),
    ).toBeVisible();
    await expect(
      page.getByText('Failed to validate password setup link.', {
        exact: true,
      }),
    ).toBeVisible();
  });

  test('shows fixed application copy for callback failures', async ({
    page,
  }) => {
    await page.goto(
      '/auth/callback?error=access_denied&error_description=Sensitive+provider+detail',
    );

    await expect(page).toHaveURL(/\/signin\?auth_error=callback$/);
    await expect(
      page.getByText('Unable to complete sign in. Please try again.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText('Sensitive provider detail')).toHaveCount(0);
  });

  test('maps provider error fragments to the same fixed application copy', async ({
    page,
  }) => {
    await page.goto(
      '/auth/callback#error=access_denied&error_description=Sensitive+fragment+detail',
    );

    await expect(page).toHaveURL(/\/signin\?auth_error=callback$/);
    await expect(
      page.getByText('Unable to complete sign in. Please try again.', {
        exact: true,
      }),
    ).toBeVisible();
    await expect(page.getByText('Sensitive fragment detail')).toHaveCount(0);
  });
});
