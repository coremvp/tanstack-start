import type { Page } from '@playwright/test';

// Keep requests in the browser so authentication and cookies follow the UI.
export async function browserJson(
  page: Page,
  path: string,
  init?: { method?: string; body?: unknown },
) {
  if (!path.startsWith('/') || path.startsWith('//')) {
    throw new Error('E2E browser requests must use a same-origin path.');
  }
  return page.evaluate(async ({ path, init }) => {
    const response = await fetch(path, {
      method: init?.method,
      credentials: 'same-origin',
      body: init?.body === undefined ? undefined
        : typeof init.body === 'string' ? init.body : JSON.stringify(init.body),
      headers: init?.body === undefined ? undefined
        : { 'Content-Type': 'application/json' },
    });
    return {
      ok: response.ok,
      status: response.status,
      body: response.headers.get('content-type')?.includes('application/json')
        ? await response.json() : null,
    };
  }, { path, init });
}
