import { expect, test } from '@playwright/test';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

test('server MDX hydrates its copy controls and keeps protected bodies out of public assets', async ({ page, context, request }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  const response = await page.goto('/docs/getting-started');
  expect(response?.status()).toBe(200);
  const copy = page.getByRole('button', { name: 'Copy Text', exact: true }).first();
  const code = await copy.locator('xpath=ancestor::figure').locator('pre').textContent();
  expect(code).toBeTruthy();
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await copy.click();
  await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(code);
  expect(errors).toEqual([]);

  // Each click rechecks the raw server reader instead of retaining body text.
  const markdown = page.getByRole('button', { name: 'Copy Markdown', exact: true });
  for (let click = 0; click < 2; click++) {
    const responsePromise = page.waitForResponse(response => new URL(response.url()).pathname === '/docs/getting-started.md');
    await markdown.click();
    const raw = await responsePromise;
    expect(raw.status()).toBe(200);
    expect(raw.headers()['content-type']).toBe('text/markdown; charset=utf-8');
    const text = await raw.text();
    expect(text).toContain('# Getting Started');
    await expect.poll(() => page.evaluate(() => navigator.clipboard.readText())).toBe(text);
  }

  const denied = await request.get('/docs/customization/premium-example');
  expect(denied.status()).toBe(200);
  expect(denied.headers()['cache-control']).toContain('private');
  const html = await denied.text();
  expect(html).toContain('data-testid="paywall"');
  expect(html).not.toContain('Protected template content');
  await page.goto('/docs/customization/premium-example');
  await expect(page.getByTestId('paywall')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Copy Markdown', exact: true })).toHaveCount(0);

  const missing = await page.goto('/docs/does-not-exist');
  expect(missing?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Getting Started', exact: true }).first()).toBeVisible();
  await page.screenshot({ path: 'tmp/tests/docs-not-found.png' });

  async function inspect(directory: string): Promise<void> {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const file = path.join(directory, entry.name);
      if (entry.isDirectory()) await inspect(file);
      else if (/\.(?:m?js|map|html|json|txt)$/.test(entry.name)) {
        expect(await readFile(file, 'utf8'), file).not.toContain('Protected template content');
      }
    }
  }
  await inspect(path.resolve('.output/public'));
});
