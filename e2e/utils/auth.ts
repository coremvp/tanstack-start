import { expect, type Page } from '@playwright/test';
import { browserJson } from './browser-api';
import type { TestUser } from './create-user';

async function submitAuth(page: Page, user: TestUser, path: string, endpoint: string) {
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.getByLabel('Email', { exact: true }).fill(user.email);
  await page.getByLabel('Password', { exact: true }).fill(user.password);
  const response = page.waitForResponse(item =>
    new URL(item.url()).pathname === endpoint && item.request().method() === 'POST');
  await page.locator('button[type="submit"]').click();
  expect((await response).status()).toBe(200);
}

export async function signUp(page: Page, user: TestUser) {
  await submitAuth(page, user, '/signup', '/api/auth/sign-up');
  await page.waitForURL(/\/(dashboard|pricing)|[?&]status=/, { timeout: 30000 });
}

export async function signIn(page: Page, user: TestUser) {
  await submitAuth(page, user, '/signin', '/api/auth/sign-in/password');
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/, { timeout: 30000 });
  await expectSession(page, true);
}

export async function fetchUserStatus(page: Page) {
  return browserJson(page, '/api/user/status');
}

export async function expectSession(page: Page, authenticated: boolean) {
  await expect.poll(async () => {
    const status = await fetchUserStatus(page);
    return { ok: status.ok, authenticated: status.body?.authenticated };
  }, { timeout: 10000 }).toEqual({ ok: true, authenticated });
}

export async function signOut(page: Page) {
  const response = await browserJson(page, '/api/auth/sign-out', { method: 'POST' });
  expect(response.status).toBe(200);
  await expectSession(page, false);
}
