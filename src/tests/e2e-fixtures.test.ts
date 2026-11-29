import { expect, test } from 'bun:test';
import { localUrl } from '../../e2e/utils/local-fixtures';

test('local E2E rejects missing, remote and misleading provider URLs before fixture mutation', () => {
  const name = 'COREMVP_E2E_FIXTURE_TEST_URL';
  const previous = process.env[name];
  try {
    for (const value of [undefined, 'https://project.supabase.co', 'http://localhost@remote.example', 'postgres://user:password@remote.example/database']) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
      expect(() => localUrl(name)).toThrow();
    }
    for (const value of ['http://localhost:54321', 'http://127.0.0.1:54321', 'postgres://user:password@[::1]:54322/database']) {
      process.env[name] = value;
      expect(localUrl(name)).toBe(value);
    }
  } finally {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  }
});
