import { afterEach, describe, expect, mock, test } from 'bun:test';

mock.module('@tanstack/react-start/server-only', () => ({}));

const ORIGINAL_ENV = { ...process.env };
const ORIGINAL_FETCH = globalThis.fetch;
const createMock = mock as unknown as (
  implementation?: (...args: unknown[]) => unknown,
) => {
  (...args: unknown[]): unknown;
  mock: { calls: unknown[][] };
};

const restoreEnv = () => {
  // Keep the environment object shared with Bun's import.meta.env.
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
  globalThis.fetch = ORIGINAL_FETCH;
};

afterEach(() => {
  restoreEnv();
});

describe('email delivery mode resolution', () => {
  test('defaults local development to mock mode', async () => {
    delete process.env.EMAIL_DELIVERY_MODE;
    delete process.env.USE_REAL_EMAIL;
    delete process.env.VERCEL;
    process.env.NODE_ENV = 'development';

    const { resolveEmailDeliveryMode } = await import(
      '../services/email/service'
    );

    expect(resolveEmailDeliveryMode()).toBe('mock');
  });

  test('fails closed when hosted mode is unset', async () => {
    delete process.env.EMAIL_DELIVERY_MODE;
    process.env.VERCEL = '1';

    const { resolveEmailDeliveryMode } = await import(
      '../services/email/service'
    );

    expect(() => resolveEmailDeliveryMode()).toThrow(
      /Hosted deployments require EMAIL_DELIVERY_MODE/,
    );
  });

  test('requires a token in test-capture mode', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'test_capture';
    delete process.env.TEST_EMAIL_CAPTURE_TOKEN;

    const { validateEmailDeliveryMode } = await import(
      '../services/email/service'
    );

    expect(() => validateEmailDeliveryMode('test_capture')).toThrow(
      /TEST_EMAIL_CAPTURE_TOKEN/,
    );
  });

  test('Node production requires explicit delivery and rejects mock success', async () => {
    delete process.env.VERCEL;
    process.env.NODE_ENV = 'production';
    delete process.env.EMAIL_DELIVERY_MODE;
    const { resolveEmailDeliveryMode, validateEmailDeliveryMode } = await import(
      '../services/email/service'
    );
    expect(() => resolveEmailDeliveryMode()).toThrow(/Hosted deployments require EMAIL_DELIVERY_MODE/);
    process.env.EMAIL_DELIVERY_MODE = 'mock';
    expect(() => validateEmailDeliveryMode()).toThrow(/Hosted deployments cannot use EMAIL_DELIVERY_MODE=mock/);
  });

  test('accepts protected test-capture configuration', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'test_capture';
    process.env.TEST_EMAIL_CAPTURE_TOKEN = 'test-token';

    const { validateEmailDeliveryMode } = await import(
      '../services/email/service'
    );

    expect(() => validateEmailDeliveryMode('test_capture')).not.toThrow();
  });

  test('real onboarding email sends deterministic idempotency key to Resend', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'real';
    process.env.RESEND_API_KEY = 're_test';
    process.env.RESEND_FROM_EMAIL = 'onboarding@example.com';
    const fetchMock = createMock(async () =>
      Response.json({
        id: 'email-message-1',
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { EmailService } = await import('../services/email/service');
    const result = await new EmailService().sendOnboardingEmail({
      checkoutSessionId: 'cs_test',
      idempotencyKey: 'onboarding-email/cs_test',
      passwordSetupLink: 'https://example.supabase.co/recovery',
      to: 'buyer@example.com',
    });

    expect(result).toEqual({
      messageId: 'email-message-1',
      success: true,
    });
    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    expect(requestInit.headers).toEqual({
      Authorization: 'Bearer re_test',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'onboarding-email/cs_test',
    });
  });

  test('real subscription welcome email sends deterministic idempotency key to Resend', async () => {
    process.env.EMAIL_DELIVERY_MODE = 'real';
    process.env.RESEND_API_KEY = 're_test';
    process.env.RESEND_FROM_EMAIL = 'onboarding@example.com';
    const fetchMock = createMock(async () =>
      Response.json({
        id: 'email-message-2',
      }),
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { EmailService } = await import('../services/email/service');
    const result = await new EmailService().sendSubscriptionWelcomeEmail({
      dashboardLink: 'https://app.example.com/dashboard',
      idempotencyKey: 'subscription-welcome/cs_test',
      to: 'subscriber@example.com',
    });

    expect(result).toEqual({
      messageId: 'email-message-2',
      success: true,
    });
    const requestInit = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const body = JSON.parse(String(requestInit.body)) as {
      html: string;
      subject: string;
      text: string;
      to: string;
    };
    expect(body).toMatchObject({
      subject: 'Your CoreMVP TanStack Start subscription is active',
      to: 'subscriber@example.com',
    });
    expect(body.html).toContain('CoreMVP logo');
    expect(body.text).toContain('https://app.example.com/dashboard');
    expect(requestInit.headers).toEqual({
      Authorization: 'Bearer re_test',
      'Content-Type': 'application/json',
      'Idempotency-Key': 'subscription-welcome/cs_test',
    });
  });
});
