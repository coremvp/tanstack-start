import { afterEach, describe, expect, mock, test } from 'bun:test';
import { Hono } from 'hono';

mock.module('@tanstack/react-start/server-only', () => ({}));
mock.module('@/lib/source', () => ({
  source: {
    getPages: () => [],
  },
}));

type MockFn = {
  (...args: unknown[]): unknown;
  mock: { calls: unknown[][] };
  mockImplementation: (implementation: (...args: unknown[]) => unknown) => MockFn;
  mockRejectedValueOnce: (value: unknown) => MockFn;
  mockReset: () => void;
  mockResolvedValue: (value: unknown) => MockFn;
  mockResolvedValueOnce: (value: unknown) => MockFn;
  mockReturnValueOnce: (value: unknown) => MockFn;
};

const createMock = mock as unknown as (implementation?: (...args: unknown[]) => unknown) => MockFn;

const ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_MS = 10 * 60 * 1000;

type StoredWebhookEvent = {
  attemptCount: number;
  eventId: string;
  eventType: string;
  lastError: string | null;
  status: 'processing' | 'completed' | 'failed';
  updatedAt: Date;
};

type StoredOnboardingDelivery = {
  checkoutSessionId: string;
  deliveryMode: string;
  e2eRunId: string | null;
  email: string;
  idempotencyKey: string;
  lastError: string | null;
  passwordSetupLink: string | null;
  providerMessageId: string | null;
  sentAt: Date | null;
  status: 'pending' | 'sending' | 'sent' | 'failed';
  updatedAt: Date;
};

type WebhookMocks = {
  constructEvent: MockFn;
  createUser: MockFn;
  customerFindByStripeId: MockFn;
  customerUpsert: MockFn;
  generateLink: MockFn;
  listLineItems: MockFn;
  listUsers: MockFn;
  paymentIntentsRetrieve: MockFn;
  sendOnboardingEmail: MockFn;
  sendSubscriptionWelcomeEmail: MockFn;
  onboardingDeliveries: Map<string, StoredOnboardingDelivery>;
  markOnboardingSent: MockFn;
  subscriptionRetrieve: MockFn;
  subscriptionUpsert: MockFn;
  userUpsert: MockFn;
  webhookEvents: Map<string, StoredWebhookEvent>;
};

const getMocks = (): WebhookMocks => {
  const globalWithMocks = globalThis as typeof globalThis & {
    __nextjsBillingWebhookMocks?: WebhookMocks;
  };

  globalWithMocks.__nextjsBillingWebhookMocks ??= {
    constructEvent: createMock(),
    createUser: createMock(),
    customerFindByStripeId: createMock(),
    customerUpsert: createMock(),
    generateLink: createMock(),
    listLineItems: createMock(),
    listUsers: createMock(),
    paymentIntentsRetrieve: createMock(),
    sendOnboardingEmail: createMock(),
    sendSubscriptionWelcomeEmail: createMock(),
    onboardingDeliveries: new Map(),
    markOnboardingSent: createMock(),
    subscriptionRetrieve: createMock(),
    subscriptionUpsert: createMock(),
    userUpsert: createMock(),
    webhookEvents: new Map(),
  };

  return globalWithMocks.__nextjsBillingWebhookMocks;
};

mock.module('@/utils/stripe/config', () => ({
  stripe: {
    checkout: {
      sessions: {
        listLineItems: getMocks().listLineItems,
      },
    },
    paymentIntents: {
      retrieve: getMocks().paymentIntentsRetrieve,
    },
    subscriptions: {
      retrieve: getMocks().subscriptionRetrieve,
    },
    webhooks: {
      constructEvent: getMocks().constructEvent,
    },
  },
}));

mock.module('@/lib/db/repositories/billing.repository', () => ({
  BillingRepository: {
    findCustomerByStripeId: getMocks().customerFindByStripeId,
    upsertCustomer: getMocks().customerUpsert,
    upsertSubscription: getMocks().subscriptionUpsert,
  },
}));

mock.module('@/lib/db/repositories/user.repository', () => ({
  UserRepository: {
    updateBillingDetails: createMock(),
    upsert: getMocks().userUpsert,
  },
}));

mock.module('@/lib/supabase/admin', () => ({
  createSupabaseAdminClient: () => ({
    auth: {
      admin: {
        createUser: getMocks().createUser,
        generateLink: getMocks().generateLink,
        listUsers: getMocks().listUsers,
      },
    },
  }),
}));

mock.module('@/services/email', () => ({
  emailService: {
    sendOnboardingEmail: getMocks().sendOnboardingEmail,
    sendSubscriptionWelcomeEmail: getMocks().sendSubscriptionWelcomeEmail,
  },
  resolveEmailDeliveryMode: () => 'test_capture',
}));

mock.module('@/lib/db/repositories/onboarding-email-delivery.repository', () => ({
    ONBOARDING_EMAIL_DELIVERY_STATUS: {
      failed: 'failed',
      pending: 'pending',
      sending: 'sending',
      sent: 'sent',
    },
    ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_SECONDS: 10 * 60,
    OnboardingEmailDeliveryRepository: {
      claimForSending: async (checkoutSessionId: string) => {
        const store = getMocks().onboardingDeliveries;
        const existing = store.get(checkoutSessionId);
        const staleSending =
          existing?.status === 'sending' &&
        existing.updatedAt.getTime() <= Date.now() - ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_MS;
        if (
          !existing ||
        (existing.status !== 'pending' && existing.status !== 'failed' && !staleSending)
        ) {
          return null;
        }
        const record: StoredOnboardingDelivery = {
          ...existing,
          lastError: null,
          status: 'sending',
          updatedAt: new Date(),
        };
        store.set(checkoutSessionId, record);
        return record;
      },
      findByCheckoutSessionId: async (checkoutSessionId: string) =>
        getMocks().onboardingDeliveries.get(checkoutSessionId) ?? null,
      findOrCreatePending: async (delivery: {
        checkoutSessionId: string;
        deliveryMode: string;
        e2eRunId?: string;
        email: string;
        idempotencyKey: string;
      }) => {
        const store = getMocks().onboardingDeliveries;
        const existing = store.get(delivery.checkoutSessionId);
        if (existing) return existing;
        const record: StoredOnboardingDelivery = {
          checkoutSessionId: delivery.checkoutSessionId,
          deliveryMode: delivery.deliveryMode,
          e2eRunId: delivery.e2eRunId ?? null,
          email: delivery.email,
          idempotencyKey: delivery.idempotencyKey,
          lastError: null,
          passwordSetupLink: null,
          providerMessageId: null,
          sentAt: null,
          status: 'pending',
          updatedAt: new Date(),
        };
        store.set(delivery.checkoutSessionId, record);
        return record;
      },
    idempotencyKey: (checkoutSessionId: string) => `onboarding-email/${checkoutSessionId}`,
      markFailed: async (checkoutSessionId: string, error: unknown) => {
        const store = getMocks().onboardingDeliveries;
        const existing = store.get(checkoutSessionId);
        if (!existing) throw new Error('missing delivery');
        const record: StoredOnboardingDelivery = {
          ...existing,
          lastError: error instanceof Error ? error.message : String(error),
          status: 'failed',
          updatedAt: new Date(),
        };
        store.set(checkoutSessionId, record);
        return record;
      },
      markSent: getMocks().markOnboardingSent,
      storePasswordSetupLinkIfMissing: async (
        checkoutSessionId: string,
        passwordSetupLink: string,
      ) => {
        const store = getMocks().onboardingDeliveries;
        const existing = store.get(checkoutSessionId);
        if (!existing) throw new Error('missing delivery');
        if (existing.passwordSetupLink) return existing;
        const record: StoredOnboardingDelivery = {
          ...existing,
          passwordSetupLink,
          updatedAt: new Date(),
        };
        store.set(checkoutSessionId, record);
        return record;
      },
    },
}));

mock.module('@/lib/db/repositories/stripe-webhook-event.repository', () => ({
  STRIPE_WEBHOOK_EVENT_PROCESSING_TIMEOUT_SECONDS: 10 * 60,
  STRIPE_WEBHOOK_EVENT_STATUS: {
    completed: 'completed',
    failed: 'failed',
    processing: 'processing',
  },
  StripeWebhookEventRepository: {
    findByEventId: async (eventId: string) => getMocks().webhookEvents.get(eventId) ?? null,
    insertProcessing: async (event: { eventId: string; eventType: string }) => {
      const store = getMocks().webhookEvents;
      if (store.has(event.eventId)) return null;

      const record: StoredWebhookEvent = {
        attemptCount: 0,
        eventId: event.eventId,
        eventType: event.eventType,
        lastError: null,
        status: 'processing',
        updatedAt: new Date(),
      };
      store.set(event.eventId, record);
      return record;
    },
    markCompleted: async (eventId: string) => {
      const store = getMocks().webhookEvents;
      const existing = store.get(eventId);
      if (existing) {
        store.set(eventId, {
          ...existing,
          lastError: null,
          status: 'completed',
          updatedAt: new Date(),
        });
      }
    },
    markFailed: async (eventId: string, error: unknown) => {
      const store = getMocks().webhookEvents;
      const existing = store.get(eventId);
      const message = error instanceof Error ? error.message : String(error);
      if (existing) {
        store.set(eventId, {
          ...existing,
          lastError: message.slice(0, 1000),
          status: 'failed',
          updatedAt: new Date(),
        });
      }
    },
    reclaimFailed: async (eventId: string) => {
      const store = getMocks().webhookEvents;
      const existing = store.get(eventId);
      if (!existing || existing.status !== 'failed') return null;
      const record: StoredWebhookEvent = {
        ...existing,
        attemptCount: existing.attemptCount + 1,
        lastError: null,
        status: 'processing',
        updatedAt: new Date(),
      };
      store.set(eventId, record);
      return record;
    },
    reclaimStaleProcessing: async (eventId: string, staleBefore: Date) => {
      const store = getMocks().webhookEvents;
      const existing = store.get(eventId);
      if (!existing || existing.status !== 'processing' || existing.updatedAt > staleBefore) {
        return null;
      }
      const record: StoredWebhookEvent = {
        ...existing,
        attemptCount: existing.attemptCount + 1,
        lastError: null,
        status: 'processing',
        updatedAt: new Date(),
      };
      store.set(eventId, record);
      return record;
    },
  },
}));

const mocks = getMocks();
const ORIGINAL_ENV = { ...process.env };

const paymentEvent = (overrides: Record<string, unknown> = {}) => ({
  created: 1772236800,
  data: {
    object: {
      customer: 'cus_paid',
      customer_details: {
        email: 'buyer@example.com',
      },
      id: 'cs_paid',
      metadata: {
        checkoutSessionId: 'cs_paid',
        e2eRunId: 'run-local',
        priceId: 'price_lifetime',
      },
      mode: 'payment',
      ...overrides,
    },
  },
  id: 'evt_payment',
  type: 'checkout.session.completed',
});

const subscriptionEvent = () => ({
  created: 1772236800,
  data: {
    object: {
      customer: 'cus_subscription',
      customer_details: {
        email: 'subscriber@example.com',
      },
      id: 'cs_subscription',
      metadata: {
        checkoutSessionId: 'cs_subscription',
        priceId: 'price_subscription',
      },
      mode: 'subscription',
      subscription: 'sub_test',
    },
  },
  id: 'evt_subscription',
  type: 'checkout.session.completed',
});

const signedRequest = (body = 'valid-body', signature = 'valid-signature') =>
  new Request('https://app.example.com/api/webhooks/stripe', {
    body,
    headers: {
      'stripe-signature': signature,
    },
    method: 'POST',
  });

const requestWebhook = async (request: Request) => {
  const { webhookRoutes } = await import('../api/routes/webhooks');
  const app = new Hono().basePath('/api');
  app.route('/webhooks', webhookRoutes);
  return app.request(request);
};

const resetMocks = () => {
  for (const item of [
    mocks.constructEvent,
    mocks.createUser,
    mocks.customerFindByStripeId,
    mocks.customerUpsert,
    mocks.generateLink,
    mocks.listLineItems,
    mocks.listUsers,
    mocks.paymentIntentsRetrieve,
    mocks.sendOnboardingEmail,
    mocks.sendSubscriptionWelcomeEmail,
    mocks.markOnboardingSent,
    mocks.subscriptionRetrieve,
    mocks.subscriptionUpsert,
    mocks.userUpsert,
  ]) {
    item.mockReset();
  }

  // Keep the environment object shared with Bun's import.meta.env.
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
  process.env.NEXT_PUBLIC_APP_URL = 'https://app.example.com';
  process.env.STRIPE_WEBHOOK_SECRET = 'whsec_test';
  mocks.webhookEvents.clear();
  mocks.onboardingDeliveries.clear();
  mocks.constructEvent.mockImplementation((body: unknown, signature: unknown) => {
    if (body !== 'valid-body' || signature !== 'valid-signature') {
      throw new Error('invalid signature');
    }
    return paymentEvent();
  });
  mocks.listUsers.mockResolvedValue({ data: { users: [] } });
  mocks.createUser.mockResolvedValue({
    data: {
      user: {
        email: 'buyer@example.com',
        id: '00000000-0000-0000-0000-000000000001',
        user_metadata: {},
      },
    },
  });
  mocks.userUpsert.mockResolvedValue({
    id: '00000000-0000-0000-0000-000000000001',
  });
  mocks.generateLink.mockResolvedValue({
    data: {
      properties: {
        action_link: 'https://example.supabase.co/recovery',
      },
    },
  });
  mocks.sendOnboardingEmail.mockResolvedValue({
    messageId: 'capture-1',
    success: true,
  });
  mocks.sendSubscriptionWelcomeEmail.mockResolvedValue({
    messageId: 'test_capture-1',
    success: true,
  });
  mocks.markOnboardingSent.mockImplementation(async (paramsInput: unknown) => {
      const params = paramsInput as {
        checkoutSessionId: string;
        providerMessageId?: string | null;
      };
      const existing = mocks.onboardingDeliveries.get(params.checkoutSessionId);
      if (!existing) throw new Error('missing delivery');
      const record: StoredOnboardingDelivery = {
        ...existing,
        lastError: null,
        providerMessageId: params.providerMessageId ?? null,
        sentAt: new Date(),
        status: 'sent',
        updatedAt: new Date(),
      };
      mocks.onboardingDeliveries.set(params.checkoutSessionId, record);
      return record;
  });
  mocks.customerUpsert.mockResolvedValue({});
  mocks.customerFindByStripeId.mockResolvedValue({
    userId: '00000000-0000-0000-0000-000000000001',
  });
  mocks.subscriptionRetrieve.mockResolvedValue({
    cancel_at: null,
    cancel_at_period_end: false,
    canceled_at: null,
    created: 1772236800,
    customer: 'cus_subscription',
    default_payment_method: null,
    ended_at: null,
    id: 'sub_test',
    items: {
      data: [
        {
          current_period_end: 1774915200,
          current_period_start: 1772236800,
          price: {
            id: 'price_subscription',
          },
        },
      ],
    },
    metadata: {},
    status: 'active',
    trial_end: null,
    trial_start: null,
  });
  mocks.subscriptionUpsert.mockResolvedValue({});
};

afterEach(() => {
  resetMocks();
});

describe('Stripe webhook route signature handling', () => {
  test('returns 400 without a signature and writes no webhook event row', async () => {
    resetMocks();
    const response = await requestWebhook(
      new Request('https://app.example.com/api/webhooks/stripe', {
        body: 'valid-body',
        method: 'POST',
      }),
    );

    expect(response.status).toBe(400);
    expect(mocks.webhookEvents.size).toBe(0);
  });

  test('returns 400 for a wrong webhook secret and writes no row', async () => {
    resetMocks();
    const response = await requestWebhook(signedRequest('valid-body', 'wrong-signature'));

    expect(response.status).toBe(400);
    expect(mocks.webhookEvents.size).toBe(0);
  });

  test('returns 400 for a mutated body and writes no row', async () => {
    resetMocks();
    const response = await requestWebhook(signedRequest('mutated-body'));

    expect(response.status).toBe(400);
    expect(mocks.webhookEvents.size).toBe(0);
  });
});

describe('Stripe webhook billing truth', () => {
  test('checkout.session.completed writes lifetime purchase truth and onboarding capture identity', async () => {
    resetMocks();
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(200);
    expect(mocks.userUpsert.mock.calls[0]?.[0]).toEqual({
      avatarUrl: null,
      email: 'buyer@example.com',
      fullName: null,
      id: '00000000-0000-0000-0000-000000000001',
    });
    expect(mocks.customerUpsert.mock.calls[1]?.[0]).toEqual({
      priceId: 'price_lifetime',
      purchasedAt: new Date(1772236800 * 1000),
      stripeCustomerId: 'cus_paid',
      userId: '00000000-0000-0000-0000-000000000001',
    });
    expect(mocks.sendOnboardingEmail.mock.calls[0]?.[0]).toEqual({
      checkoutSessionId: 'cs_paid',
      e2eRunId: 'run-local',
      idempotencyKey: 'onboarding-email/cs_paid',
      passwordSetupLink: 'https://example.supabase.co/recovery',
      to: 'buyer@example.com',
    });
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('sent');
    expect(mocks.onboardingDeliveries.get('cs_paid')?.passwordSetupLink).toBe(
      'https://example.supabase.co/recovery',
    );
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('completed');
  });

  test('existing guest Auth user receives one durable onboarding email', async () => {
    resetMocks();
    mocks.listUsers.mockResolvedValueOnce({
      data: {
        users: [
          {
            id: '00000000-0000-0000-0000-000000000777',
            email: 'buyer@example.com',
            user_metadata: {},
          },
        ],
      },
    });
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(200);
    expect(mocks.userUpsert.mock.calls[0]?.[0]).toEqual({
      avatarUrl: null,
      email: 'buyer@example.com',
      fullName: null,
      id: '00000000-0000-0000-0000-000000000777',
    });
    expect(mocks.createUser.mock.calls.length).toBe(0);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    expect(mocks.generateLink.mock.calls[0]?.[0]).toEqual({
      email: 'buyer@example.com',
      options: {
        redirectTo: 'https://app.example.com/auth/reset-password',
      },
      type: 'recovery',
    });
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(1);
    expect(mocks.sendOnboardingEmail.mock.calls[0]?.[0]).toEqual({
      checkoutSessionId: 'cs_paid',
      e2eRunId: 'run-local',
      idempotencyKey: 'onboarding-email/cs_paid',
      passwordSetupLink: 'https://example.supabase.co/recovery',
      to: 'buyer@example.com',
    });
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('sent');
  });

  test('authenticated checkout uses client_reference_id and skips onboarding', async () => {
    resetMocks();
    mocks.constructEvent.mockReturnValueOnce(
      paymentEvent({
        client_reference_id: '00000000-0000-0000-0000-000000000999',
        id: 'cs_authenticated',
      }),
    );
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(200);
    expect(mocks.customerUpsert.mock.calls[1]?.[0]).toEqual({
      priceId: 'price_lifetime',
      purchasedAt: new Date(1772236800 * 1000),
      stripeCustomerId: 'cus_paid',
      userId: '00000000-0000-0000-0000-000000000999',
    });
    expect(mocks.listUsers.mock.calls.length).toBe(0);
    expect(mocks.createUser.mock.calls.length).toBe(0);
    expect(mocks.generateLink.mock.calls.length).toBe(0);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(0);
    expect(mocks.onboardingDeliveries.size).toBe(0);
  });

  test('subscription checkout writes subscription truth without lifetime truth', async () => {
    resetMocks();
    mocks.constructEvent.mockReturnValueOnce(subscriptionEvent());
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(200);
    expect(mocks.customerUpsert.mock.calls[0]?.[0]).toEqual({
      stripeCustomerId: 'cus_subscription',
      userId: '00000000-0000-0000-0000-000000000001',
    });
    expect(mocks.customerUpsert.mock.calls.length).toBe(1);
    expect(mocks.subscriptionRetrieve.mock.calls[0]).toEqual([
      'sub_test',
      {
        expand: ['default_payment_method'],
      },
    ]);
    const subscriptionUpsert = mocks.subscriptionUpsert.mock.calls[0]?.[0] as {
      id?: string;
      priceId?: string;
      status?: string;
      userId?: string;
    };
    expect(subscriptionUpsert.id).toBe('sub_test');
    expect(subscriptionUpsert.priceId).toBe('price_subscription');
    expect(subscriptionUpsert.status).toBe('active');
    expect(subscriptionUpsert.userId).toBe('00000000-0000-0000-0000-000000000001');
    expect(mocks.sendSubscriptionWelcomeEmail.mock.calls[0]?.[0]).toEqual({
      dashboardLink: 'https://app.example.com/dashboard',
      idempotencyKey: 'subscription-welcome/cs_subscription',
      to: 'subscriber@example.com',
    });
  });

  test('duplicate completed events return duplicate success without side effects', async () => {
    resetMocks();
    const firstResponse = await requestWebhook(signedRequest());
    const secondResponse = await requestWebhook(signedRequest());

    expect(firstResponse.status).toBe(200);
    expect(secondResponse.status).toBe(200);
    expect(await secondResponse.json()).toEqual({
      duplicate: true,
      ok: true,
    });
    expect(mocks.customerUpsert.mock.calls.length).toBe(2);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(1);
    expect(mocks.sendSubscriptionWelcomeEmail.mock.calls.length).toBe(0);
  });

  test('send succeeds, mark-sent fails, fresh retry keeps webhook unacknowledged without marking sent', async () => {
    resetMocks();
    mocks.markOnboardingSent
      .mockRejectedValueOnce(new Error('delivery recording failed'))
      .mockImplementation(async (paramsInput: unknown) => {
        const params = paramsInput as { checkoutSessionId: string };
        const existing = mocks.onboardingDeliveries.get(params.checkoutSessionId);
        if (!existing) throw new Error('missing delivery');
        const record: StoredOnboardingDelivery = {
          ...existing,
          lastError: null,
          providerMessageId: 'capture-1',
          sentAt: new Date(),
          status: 'sent',
          updatedAt: new Date(),
        };
        mocks.onboardingDeliveries.set(params.checkoutSessionId, record);
        return record;
      });
    const failedResponse = await requestWebhook(signedRequest());

    expect(failedResponse.status).toBe(500);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(1);
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('failed');
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('sending');

    const retryResponse = await requestWebhook(signedRequest());

    expect(retryResponse.status).toBe(500);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(1);
    expect(mocks.markOnboardingSent.mock.calls.length).toBe(1);
    expect(mocks.onboardingDeliveries.get('cs_paid')?.passwordSetupLink).toBe(
      'https://example.supabase.co/recovery',
    );
    expect(mocks.onboardingDeliveries.get('cs_paid')?.idempotencyKey).toBe(
      'onboarding-email/cs_paid',
    );
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('sending');
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('failed');
  });

  test('stale sending retry reuses the stored setup link/idempotency key and completes the webhook', async () => {
    resetMocks();
    mocks.markOnboardingSent
      .mockRejectedValueOnce(new Error('delivery recording failed'))
      .mockImplementation(async (paramsInput: unknown) => {
        const params = paramsInput as { checkoutSessionId: string };
        const existing = mocks.onboardingDeliveries.get(params.checkoutSessionId);
        if (!existing) throw new Error('missing delivery');
        const record: StoredOnboardingDelivery = {
          ...existing,
          lastError: null,
          providerMessageId: 'capture-1',
          sentAt: new Date(),
          status: 'sent',
          updatedAt: new Date(),
        };
        mocks.onboardingDeliveries.set(params.checkoutSessionId, record);
        return record;
      });
    const failedResponse = await requestWebhook(signedRequest());

    expect(failedResponse.status).toBe(500);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(1);
    const delivery = mocks.onboardingDeliveries.get('cs_paid');
    expect(delivery?.status).toBe('sending');
    if (!delivery) throw new Error('missing delivery');
    mocks.onboardingDeliveries.set('cs_paid', {
      ...delivery,
      updatedAt: new Date(Date.now() - ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_MS - 1000),
    });

    const retryResponse = await requestWebhook(signedRequest());

    expect(retryResponse.status).toBe(200);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(2);
    expect(mocks.markOnboardingSent.mock.calls.length).toBe(2);
    const retryPayload = mocks.sendOnboardingEmail.mock.calls[1]?.[0] as {
      idempotencyKey?: string;
      passwordSetupLink?: string;
    };
    expect(retryPayload.idempotencyKey).toBe('onboarding-email/cs_paid');
    expect(retryPayload.passwordSetupLink).toBe('https://example.supabase.co/recovery');
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('sent');
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('completed');
  });

  test('onboarding delivery failure is not acknowledged and marks webhook failed', async () => {
    resetMocks();
    mocks.sendOnboardingEmail.mockResolvedValueOnce({
      error: 'capture write failed',
      success: false,
    });
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(500);
    expect(mocks.onboardingDeliveries.get('cs_paid')?.status).toBe('failed');
    expect(mocks.onboardingDeliveries.get('cs_paid')?.lastError).toBe('capture write failed');
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('failed');
  });

  test('failed onboarding retry does not regenerate the password setup link', async () => {
    resetMocks();
    mocks.sendOnboardingEmail
      .mockResolvedValueOnce({
        error: 'temporary provider failure',
        success: false,
      })
      .mockResolvedValueOnce({
        messageId: 'capture-2',
        success: true,
      });
    const failedResponse = await requestWebhook(signedRequest());
    const retryResponse = await requestWebhook(signedRequest());

    expect(failedResponse.status).toBe(500);
    expect(retryResponse.status).toBe(200);
    expect(mocks.generateLink.mock.calls.length).toBe(1);
    const retryPayload = mocks.sendOnboardingEmail.mock.calls[1]?.[0] as {
      idempotencyKey?: string;
      passwordSetupLink?: string;
    };
    expect(retryPayload.idempotencyKey).toBe('onboarding-email/cs_paid');
    expect(retryPayload.passwordSetupLink).toBe('https://example.supabase.co/recovery');
  });

  test('fresh duplicate processing events return 409 without side effects', async () => {
    resetMocks();
    mocks.webhookEvents.set('evt_payment', {
      attemptCount: 0,
      eventId: 'evt_payment',
      eventType: 'checkout.session.completed',
      lastError: null,
      status: 'processing',
      updatedAt: new Date(),
    });
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      ok: false,
      status: 'processing',
    });
    expect(mocks.customerUpsert.mock.calls.length).toBe(0);
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(0);
  });

  test('failed events retry and transition to completed after successful replay', async () => {
    resetMocks();
    mocks.customerUpsert
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('temporary purchase write failure'))
      .mockResolvedValue({});
    const failedResponse = await requestWebhook(signedRequest());

    expect(failedResponse.status).toBe(500);
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('failed');
    expect(mocks.webhookEvents.get('evt_payment')?.lastError).toBe(
      'temporary purchase write failure',
    );

    const retryResponse = await requestWebhook(signedRequest());

    expect(retryResponse.status).toBe(200);
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('completed');
    expect(mocks.webhookEvents.get('evt_payment')?.attemptCount).toBe(1);
  });

  test('failed purchase truth persistence is not acknowledged as success', async () => {
    resetMocks();
    mocks.customerUpsert
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new Error('customer purchase update failed'));
    const response = await requestWebhook(signedRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      message: 'Webhook processing failed',
      ok: false,
    });
    expect(mocks.webhookEvents.get('evt_payment')?.status).toBe('failed');
    expect(mocks.sendOnboardingEmail.mock.calls.length).toBe(0);
  });
});
