import { expect, test } from 'bun:test';

test('a Worker without a database binding keeps accounts unavailable', () => {
  const code = `
    import { mock } from 'bun:test';
    mock.module('@tanstack/react-start/server-only', () => ({}));
    mock.module('cloudflare:workers', () => ({ env: {} }));
    const worker = await import('./src/lib/db/worker-database.cloudflare.ts');
    let bindingChecks = 0;
    mock.module('@/lib/db/worker-database.node', () => ({ getWorkerDatabaseUrl: () => { bindingChecks++; return worker.getWorkerDatabaseUrl(); } }));
    mock.module('@/lib/db/database', () => ({ withRequestDatabase: (next) => next() }));
    mock.module('@tanstack/react-start', () => ({
      createMiddleware: () => ({ server: (handler) => handler }),
      createCsrfMiddleware: () => null,
      createStart: (factory) => factory(),
    }));
    mock.module('@/services/user/service', () => ({
      fetchAuthenticatedUserStatus: () => { throw new Error('Unexpected user lookup'); },
    }));
    const { startInstance } = await import('./src/start.ts');
    const { getUserPurchaseStatus } = await import('./src/lib/auth/server.ts');
    const session = startInstance.requestMiddleware[2];
    const response = await session({
      request: new Request('https://example.com/api/user'), handlerType: 'router',
      next: () => { throw new Error('Unexpected API handler'); },
    });
    console.log(JSON.stringify({ status: response.status, body: await response.json(), user: await getUserPurchaseStatus(), bindingChecks }));
  `;
  const result = Bun.spawnSync([process.execPath, '--no-env-file', '-e', code], {
    cwd: process.cwd(),
    env: { ...process.env, CLOUDFLARE_WORKER: 'true', NEXT_PUBLIC_SUPABASE_URL: 'https://example.supabase.co', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-public-key' },
    stdout: 'pipe', stderr: 'pipe',
  });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  expect(JSON.parse(result.stdout.toString())).toEqual({
    status: 503,
    body: { message: 'Connect your database to enable accounts.' },
    user: null,
    bindingChecks: 2,
  });
});
