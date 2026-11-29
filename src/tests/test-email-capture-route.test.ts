import { afterEach, describe, expect, mock, test } from 'bun:test';

mock.module('@tanstack/react-start/server-only', () => ({}));
mock.module('@/lib/source', () => ({
  source: {
    getPages: () => [],
  },
}));

const ORIGINAL_ENV = { ...process.env };

const restoreEnv = () => {
  // Keep the environment object shared with Bun's import.meta.env.
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
};

const request = (url: string, token?: string) =>
  new Request(url, {
    headers: token
      ? {
          Authorization: `Bearer ${token}`,
        }
      : undefined,
  });

afterEach(() => {
  restoreEnv();
});

describe('test email capture route safety', () => {
  test('returns 404 when test capture is disabled', async () => {
    delete process.env.EMAIL_DELIVERY_MODE;
    delete process.env.TEST_EMAIL_CAPTURE_TOKEN;

    const { apiApp } = await import('../api/app');

    const response = await apiApp.request(
      request('https://example.com/api/testing/email-captures/onboarding'),
    );

    expect(response.status).toBe(404);
  });

  test('returns 401 when token is missing or wrong', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'test_capture';
    process.env.TEST_EMAIL_CAPTURE_TOKEN = 'expected-token';

    const { apiApp } = await import('../api/app');

    const response = await apiApp.request(
      request(
        'https://example.com/api/testing/email-captures/onboarding?email=a@example.com&e2eRunId=run',
        'wrong-token',
      ),
    );

    expect(response.status).toBe(401);
  });

  test('requires email and e2eRunId before querying captures', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'test_capture';
    process.env.TEST_EMAIL_CAPTURE_TOKEN = 'expected-token';

    const { apiApp } = await import('../api/app');

    const response = await apiApp.request(
      request(
        'https://example.com/api/testing/email-captures/onboarding?email=a@example.com',
        'expected-token',
      ),
    );

    expect(response.status).toBe(400);
  });
});
