import { expect, test } from '@playwright/test';

test('root Docs Markdown aliases use the canonical reader for GET and HEAD', async ({ request }) => {
  const canonical = await request.get('/llms.mdx/docs/');
  expect(canonical.status()).toBe(200);
  expect(canonical.headers()['content-type']).toBe('text/markdown; charset=utf-8');
  expect(canonical.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
  expect(canonical.headers().vary?.split(/,\s*/)).toContain('Accept');
  const markdown = await canonical.text();
  expect(markdown.length).toBeGreaterThan(0);

  for (const path of ['/docs.md', '/docs.mdx']) {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status()).toBe(200);
    expect(await response.text()).toBe(markdown);
    for (const header of ['content-type', 'cache-control', 'vary']) {
      expect(response.headers()[header]).toBe(canonical.headers()[header]);
    }

    const head = await request.head(path, { maxRedirects: 0 });
    expect(head.status()).toBe(200);
    for (const header of ['content-type', 'cache-control', 'vary']) {
      expect(head.headers()[header]).toBe(response.headers()[header]);
    }
    expect(await head.body()).toHaveLength(0);
  }
});

test('the native API bridge preserves HEAD and adapter-owned method responses', async ({ request }) => {
  const health = await request.get('/api/health');
  expect(health.status()).toBe(200);
  expect(await health.json()).toMatchObject({
    status: 'ok', template: 'coremvp-tanstack-start',
    runtimeContract: 'coremvp-tanstack-start-local-e2e-v1',
  });

  const head = await request.head('/api/health');
  expect(head.status()).toBe(200);
  expect(head.headers()['content-type']).toBe(health.headers()['content-type']);
  expect(await head.body()).toHaveLength(0);

  // Private file middleware would require an actor if these reached Hono.
  for (const path of ['/api/health', '/api/files/avatar']) {
    const options = await request.fetch(path, { method: 'OPTIONS' });
    expect(options.status()).toBe(204);
    expect(options.headers()['allow']).toBe('DELETE, GET, HEAD, OPTIONS, PATCH, POST');
    expect(await options.body()).toHaveLength(0);

    const put = await request.put(path);
    expect(put.status()).toBe(405);
    expect(put.headers()['allow']).toBeUndefined();
    expect(await put.body()).toHaveLength(0);

    const extension = await request.fetch(path, { method: 'PROPFIND' });
    expect(extension.status()).toBe(400);
    expect(await extension.body()).toHaveLength(0);
  }
});

test('native locale mutations keep the public origin behind an HTTP proxy', async ({ page, request }) => {
  await page.goto('/');
  const canonical = await page.locator('link[rel="canonical"]').getAttribute('href');
  expect(canonical).toBeTruthy();
  const origin = new URL(canonical!);

  await page.goto('/demo/dashboard/projects');
  const mutationResponse = page.waitForResponse(response =>
    response.request().method() === 'POST' && new URL(response.url()).pathname.startsWith('/_serverFn/'));
  await page.getByRole('button', { name: 'Language', exact: true }).click();
  await page.getByRole('menuitemradio', { name: 'Français', exact: true }).click();
  const original = (await mutationResponse).request();
  const headers = {
    'Content-Type': original.headers()['content-type'],
    Accept: original.headers()['accept'],
    'x-tsr-serverfn': 'true',
    Host: 'internal.example.test',
    'X-Forwarded-Host': origin.host,
    'X-Forwarded-Proto': origin.protocol.slice(0, -1),
    Origin: origin.origin,
  };
  const endpoint = new URL(original.url());
  const allowed = await request.post(endpoint.pathname + endpoint.search, {
    headers, data: original.postData()!,
  });
  expect(allowed.status()).toBe(200);
  const cookie = allowed.headers()['set-cookie'];
  expect(cookie).toContain('coremvp_dashboard_locale=fr');
  expect(cookie).toMatch(/HttpOnly/i);
  expect(cookie).toMatch(/SameSite=Lax/i);

  const denied = await request.post(endpoint.pathname + endpoint.search, {
    headers: { ...headers, Origin: 'https://foreign.example.test' },
    data: original.postData()!,
  });
  expect(denied.status()).toBe(403);
  expect(denied.headers()['set-cookie']).toBeUndefined();
});
