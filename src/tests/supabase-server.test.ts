import { expect, test } from 'bun:test';

test('a second server client reads pending refresh chunks in the same native request', () => {
  // Use the real Start request/response scope; only the provider is controlled.
  // A child process prevents its provider mock from replacing other Auth tests.
  const code = `
    import { mock } from 'bun:test';
    import * as native from '@tanstack/start-server-core/request-response';
    mock.module('@tanstack/react-start/server-only', () => ({}));
    mock.module('@tanstack/react-start/server', () => native);
    mock.module('@supabase/ssr', () => ({
      createServerClient: (_url, _key, options) => ({ cookies: options.cookies }),
    }));
    const { createSupabaseServerClient } = await import('./src/lib/supabase/server.ts');
    const entry = native.createServerEntry({ fetch: async () => {
      const first = await createSupabaseServerClient();
      first.cookies.setAll([
        { name: 'sb-session.0', value: 'new-a', options: { path: '/', httpOnly: true, sameSite: 'lax' } },
        { name: 'sb-session.1', value: 'new-b', options: { path: '/', httpOnly: true, sameSite: 'lax' } },
        { name: 'sb-session.2', value: '', options: { path: '/', maxAge: 0 } },
      ], { 'Cache-Control': 'private, no-store', Pragma: 'no-cache' });
      const second = await createSupabaseServerClient();
      return Response.json({
        cookies: Object.fromEntries(second.cookies.getAll().map(c => [c.name, c.value])),
        cache: native.getResponseHeaders().get('cache-control'),
        setCookies: native.getResponseHeaders().getSetCookie(),
      });
    }});
    const response = await entry.fetch(new Request('http://localhost/session', {
      headers: { cookie: 'sb-session.0=old-a; sb-session.1=old-b; sb-session.2=stale; preference=retained' },
    }));
    console.log(await response.text());
  `;
  const result = Bun.spawnSync([process.execPath, '--no-env-file', '-e', code], {
    cwd: process.cwd(),
    env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54321', NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'synthetic-public-key' },
    stdout: 'pipe', stderr: 'pipe',
  });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
  const output = JSON.parse(result.stdout.toString());
  expect(output.cookies).toEqual({
    'sb-session.0': 'new-a', 'sb-session.1': 'new-b', 'sb-session.2': '', preference: 'retained',
  });
  expect(output.cache).toBe('private, no-store');
  expect(output.setCookies).toHaveLength(3);
  expect(output.setCookies[0]).toContain('HttpOnly');
  expect(output.setCookies[0]).toContain('SameSite=Lax');
  expect(output.setCookies[2]).toContain('Max-Age=0');
});
