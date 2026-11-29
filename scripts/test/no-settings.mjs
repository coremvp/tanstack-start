import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const origin = process.env.TEST_ORIGIN ?? 'http://localhost:3417';
const browser = await chromium.launch({ headless: true, args: ['--password-store=basic', '--use-mock-keychain'] });
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (entry) => { if (entry.type() === 'error') errors.push(entry.text()); });
  const api = await page.request.get(origin + '/api/user');
  assert.equal(api.status(), 503);
  const { message } = await api.json();
  assert.ok(message);
  for (const path of ['/', '/pricing', '/pricing/subscription', '/blog', '/blog/build-your-first-feature', '/changelog', '/docs', '/auth/reset-password', '/signin', '/signup']) {
    const response = await page.goto(origin + path, { waitUntil: 'networkidle' });
    assert.equal(response.status(), 200, path);
    if (['/auth/reset-password', '/signin', '/signup'].includes(path)) assert.match(await page.locator('body').innerText(), new RegExp(message.replaceAll('.', '\\.')));
  }
  await page.goto(origin + '/dashboard', { waitUntil: 'networkidle' });
  assert.equal(new URL(page.url()).pathname, '/signin');
  assert.ok((await page.locator('body').innerText()).includes(message));
  assert.equal((await page.request.get(origin + '/api/health')).status(), 200);
  assert.deepEqual(errors, []);
  console.log('Missing configuration: public pages, account denial, API and health passed.');
} finally {
  await browser.close();
}
