import { expect, type Page } from '@playwright/test';
import { signOut } from './auth';

export const PROTECTED_CONTENT_PATH = '/docs/customization/premium-example';
const PROTECTED_MARKDOWN_PATH = `${PROTECTED_CONTENT_PATH}.md`;
const PROTECTED_CONTENT_HEADING = 'Protected template content';
const PROTECTED_CONTENT_SEARCH_QUERY = 'working content-gating example';

async function expectProtectedContentAbsentFromSearch(page: Page) {
  const response = await page.request.get('/api/search', {
    params: { query: PROTECTED_CONTENT_SEARCH_QUERY },
  });
  expect(response.ok()).toBe(true);

  const serializedResults = JSON.stringify(await response.json());
  expect(serializedResults).not.toContain(PROTECTED_CONTENT_PATH);
  expect(serializedResults).not.toContain(PROTECTED_CONTENT_SEARCH_QUERY);
}

export async function expectProtectedContentDenied(page: Page) {
  await expectProtectedContentAbsentFromSearch(page);
  await page.goto(PROTECTED_CONTENT_PATH);
  await expect(page.getByTestId('paywall')).toBeVisible({ timeout: 30000 });
  await expect(
    page.getByText(PROTECTED_CONTENT_HEADING, { exact: true }),
  ).toHaveCount(0);
}

export async function expectProtectedContentAllowed(page: Page) {
  await page.goto(PROTECTED_CONTENT_PATH);
  await expect(page.getByTestId('paywall')).toHaveCount(0);
  await expect(
    page.getByRole('heading', { name: PROTECTED_CONTENT_HEADING, exact: true }),
  ).toBeVisible({ timeout: 30000 });
}

export async function copyProtectedMarkdown(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: async () => undefined },
    });
  });

  const markdownResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === PROTECTED_MARKDOWN_PATH &&
      response.request().method() === 'GET',
    { timeout: 10000 },
  );

  await page.getByRole('button', { name: 'Copy Markdown' }).click();
  const response = await markdownResponse;

  expect(response.status()).toBe(200);
  expect(await response.text()).toContain(PROTECTED_CONTENT_HEADING);
}

export async function signOutAndExpectProtectedMarkdownDenied(page: Page) {
  await signOut(page);

  await page.evaluate((markdownPath) => {
    const originalFetch = window.fetch;
    (
      window as Window & {
        __markdownDeniedResponse?: { body: string; status: number };
      }
    ).__markdownDeniedResponse = undefined;
    window.fetch = async (...args) => {
      const response = await originalFetch(...args);
      const request = args[0];
      const requestUrl = typeof request === 'string' ? request : request instanceof URL ? request.href : request.url;

      if (
        new URL(requestUrl, window.location.origin).pathname === markdownPath
      ) {
        (
          window as Window & {
            __markdownDeniedResponse?: { body: string; status: number };
          }
        ).__markdownDeniedResponse = {
          body: await response.clone().text(),
          status: response.status,
        };
      }

      return response;
    };
  }, PROTECTED_MARKDOWN_PATH);

  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Copy Markdown' }).click();
  await page.waitForFunction(
    () =>
      Boolean(
        (window as Window & { __markdownDeniedResponse?: unknown })
          .__markdownDeniedResponse,
      ),
    undefined,
    { timeout: 10000 },
  );
  const denied = await page.evaluate(
    () =>
      (
        window as Window & {
          __markdownDeniedResponse?: { body: string; status: number };
        }
      ).__markdownDeniedResponse,
  );
  expect(denied?.status).toBe(403);
  expect(denied?.body).not.toContain(PROTECTED_CONTENT_HEADING);
  expect(denied?.body).not.toContain(PROTECTED_CONTENT_SEARCH_QUERY);

  await page.reload();
  await expect(page.getByTestId('paywall')).toBeVisible({ timeout: 30000 });
  await expect(page.getByRole('button', { name: 'Copy Markdown' })).toHaveCount(
    0,
  );
}
