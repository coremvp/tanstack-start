import {
  afterAll,
  afterEach,
  describe,
  expect,
  mock,
  spyOn,
  test,
} from "bun:test";
import {
  getStripeSubscriptionOffer,
} from "../config/stripe-catalog";
import { subscriptionTiers } from "../config/pricing.config";

mock.module("@tanstack/react-start/server-only", () => ({}));

const signInWithEmail = mock(async ({ email }: { email: string }) => ({
  ok: true,
  preferredView: "email_signin" as const,
  redirectPath: `/email/${email}`,
}));
const signInWithPassword = mock(
  async ({ email, password }: { email: string; password: string }) => ({
    ok: true,
    preferredView: "password_signin" as const,
    redirectPath: `/password/${email}/${password}`,
  }),
);
const signOut = mock(async () => ({ ok: true, redirectPath: "/" }));
const signInWithOAuth = mock(async ({ provider }: { provider: string }) => ({
  ok: true,
  redirectUrl: `/oauth/${provider}`,
}));
const signUp = mock(
  async ({ email, password }: { email: string; password: string }) => ({
    ok: true,
    redirectPath: `/signup/${email}/${password}`,
  }),
);
const updateEmail = mock(async ({ email }: { email: string }) => ({
  ok: true,
  redirectPath: `/email-update/${email}`,
}));
const updateName = mock(async ({ fullName }: { fullName: string }) => ({
  ok: true,
  redirectPath: `/name-update/${fullName}`,
}));

mock.module("@/services/auth", () => ({
  signInWithEmail,
  signInWithOAuth,
  signInWithPassword,
  signOut,
  signUp,
  updateEmail,
  updateName,
}));

const checkoutWithStripe = mock(
  async (
    priceId: string,
    redirectPath: string,
    options: { e2eRunId?: string },
  ) => ({
    redirectPath: `${redirectPath}/${priceId}/${options.e2eRunId ?? ""}`,
  }),
);
const createOwnedBillingPortal = mock(async (target?: string) => ({
  url: `/portal/${target ?? "stripe:customer"}`,
}));
mock.module("@/services/billing/portal", () => ({ createOwnedBillingPortal }));
const checkoutSubscription = mock(
  async (
    tierId: string,
    billingPeriod: string,
    e2eRunId?: string,
    provider?: unknown,
  ) => ({
    checkoutUrl: `/checkout/${tierId}/${billingPeriod}/${e2eRunId ?? ""}/${provider ?? ""}`,
  }),
);
const checkoutService = await import('@/services/billing/checkout');
const checkoutSubscriptionSpy = spyOn(checkoutService, 'checkoutSubscription').mockImplementation(checkoutSubscription);

mock.module("@/services/billing", () => ({
  checkoutWithStripe,
}));

const createLifetimeCheckoutSpy = async () =>
  spyOn(
    await import("../services/billing/checkout"),
    "checkoutLifetime",
  ).mockImplementation(async (tierId, e2eRunId) => ({
    checkoutUrl: `/checkout/${tierId}/${e2eRunId ?? ""}`,
  }));

const userService = await import("@/services/user/service");
const fetchAuthenticatedUserStatus = mock(
  async (): ReturnType<typeof userService.fetchAuthenticatedUserStatus> => ({
    authenticated: true,
    data: {
      customer: null,
      email: "reader@example.com",
      lifetimePurchase: null,
      managementTargets: [],
      subscription: null,
      subscriptions: [],
    },
    hasActiveSubscription: false,
    hasLifetimePurchase: true,
    hasPurchase: true,
  }),
);
const fetchUserSubscription = mock(
  async (): ReturnType<typeof userService.fetchUserSubscription> => ({
    cancelAtPeriodEnd: false,
    currentPeriodEnd: new Date("2030-01-01T00:00:00.000Z"),
    currentPeriodStart: new Date("2029-12-01T00:00:00.000Z"),
    provider: "stripe",
    eligible: true,
    fundedFrom: null,
    fundedThrough: null,
    trialEnd: null,
    tierId: null,
    billingPeriod: null,
    reconciliationRequired: false,
    managementTarget: "stripe:subscription:sub_route",
    id: "sub_route",
    price: {
      product: {
        description: "Route subscription",
        id: "prod_route",
        name: "Route plan",
      },
    },
    priceId: "price_route",
    status: "active",
  }),
);

const userStatusSpy = spyOn(
  userService,
  "fetchAuthenticatedUserStatus",
).mockImplementation(fetchAuthenticatedUserStatus);
const userSubscriptionSpy = spyOn(
  userService,
  "fetchUserSubscription",
).mockImplementation(fetchUserSubscription);

const handleStripeWebhookEvent = mock(async (_event: unknown) => ({
  body: { ok: true },
  status: 200,
}));
const constructEvent = mock(
  (body: string, signature: string, secret: string) => ({
    body,
    id: "evt_raw_body",
    secret,
    signature,
    type: "test.event",
  }),
);

mock.module("@/utils/stripe/config", () => ({
  stripe: {
    webhooks: {
      constructEvent,
    },
  },
}));

const billingWebhookService = await import("@/services/billing/webhook");
const webhookEventSpy = spyOn(
  billingWebhookService,
  "handleStripeWebhookEvent",
).mockImplementation(handleStripeWebhookEvent);

// Module mocks persist across test files; restore only this suite's service spies.
afterAll(() => {
  checkoutSubscriptionSpy.mockRestore();
  userStatusSpy.mockRestore();
  userSubscriptionSpy.mockRestore();
  webhookEventSpy.mockRestore();
});

mock.module("@/lib/db/repositories/test-email-capture.repository", () => ({
  TestEmailCaptureRepository: {
    findLatestUnexpired: async () => null,
  },
}));

mock.module("@/lib/source", () => ({
  source: {
    getPages: () => [],
  },
}));

let searchResponse = Response.json([]);

mock.module("fumadocs-core/search/server", () => ({
  createFromSource: () => ({
    GET: async () => searchResponse,
  }),
}));

const ORIGINAL_ENV = { ...process.env };

afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in ORIGINAL_ENV)) delete process.env[key];
  Object.assign(process.env, ORIGINAL_ENV);
  searchResponse = Response.json([]);
});

const jsonRequest = (path: string, body: object) =>
  new Request(`https://example.com${path}`, {
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json", origin: "https://example.com" },
    method: "POST",
  });

describe("canonical Hono API routes", () => {
  test("preserves every auth path, normalization, cookie, and legacy alias", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const { apiApp } = await import("../api/app");

    const emailResponse = await apiApp.request(
      jsonRequest("/api/auth/sign-in/email", { email: " user@example.com " }),
    );
    const passwordResponse = await apiApp.request(
      jsonRequest("/api/auth/sign-in/password", {
        email: " user@example.com ",
        password: " password123 ",
      }),
    );

    expect(emailResponse.status).toBe(200);
    expect(
      (emailResponse.headers.get("set-cookie") ?? "").includes(
        "preferredSignInView=email_signin",
      ),
    ).toBe(true);
    expect(passwordResponse.status).toBe(200);
    expect(
      (passwordResponse.headers.get("set-cookie") ?? "").includes(
        "preferredSignInView=password_signin",
      ),
    ).toBe(true);
    expect(signInWithEmail.mock.calls.at(-1)?.[0]).toEqual({
      email: "user@example.com",
    });
    expect(signInWithPassword.mock.calls.at(-1)?.[0]).toEqual({
      email: "user@example.com",
      password: " password123 ",
    });

    for (const [path, body] of [
      ["/api/auth/sign-up", { email: " new@example.com ", password: " pass " }],
      ["/api/auth/oauth", { provider: "github" }],
      ["/api/auth/email/update", { email: " next@example.com " }],
      ["/api/auth/name/update", { fullName: " Core MVP " }],
    ] as const) {
      const request = jsonRequest(path, body);
      if (path.endsWith("/update")) {
        request.headers.set("origin", "https://example.com");
      }
      const response = await apiApp.request(request);
      expect(response.status).toBe(200);
    }
    expect(signUp.mock.calls.at(-1)?.[0]).toEqual({
      email: "new@example.com",
      password: " pass ",
    });

    const canonicalSignOut = await apiApp.request("/api/auth/sign-out", {
      method: "POST",
    });
    const legacySignOut = await apiApp.request("/api/auth/signout", {
      method: "POST",
    });
    expect(canonicalSignOut.status).toBe(200);
    expect(legacySignOut.status).toBe(200);
  });

  test("preserves clearing the optional account display name", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const { apiApp } = await import("../api/app");
    const request = jsonRequest("/api/auth/name/update", { fullName: "   " });
    request.headers.set("origin", "https://example.com");
    const response = await apiApp.request(request);
    expect(response.status).toBe(200);
    expect(updateName.mock.calls.at(-1)?.[0]).toEqual({ fullName: "" });
  });

  test("rejects unsupported OAuth providers before service work", async () => {
    const { apiApp } = await import("../api/app");
    const callCount = signInWithOAuth.mock.calls.length;

    const response = await apiApp.request(
      jsonRequest("/api/auth/oauth", { provider: "apple" }),
    );

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      ok: false,
      error: "invalid_request",
      message: "Invalid request.",
    });
    expect(signInWithOAuth.mock.calls.length).toBe(callCount);
  });

  test("rejects malformed and unauthorized intent before every downstream service", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const checkoutLifetime = await createLifetimeCheckoutSpy();
    const { apiApp } = await import("../api/app");
    const services = [
      signInWithEmail,
      signInWithPassword,
      signInWithOAuth,
      signUp,
      updateEmail,
      updateName,
      checkoutWithStripe,
      checkoutLifetime,
      checkoutSubscription,
      createOwnedBillingPortal,
    ];
    const countCalls = () =>
      services.reduce((count, service) => count + service.mock.calls.length, 0);
    const cases: Array<[string, unknown[]]> = [
      ["/api/auth/sign-in/email", [{}, { email: 42 }, { email: "not-email" }]],
      [
        "/api/auth/sign-in/password",
        [
          {},
          { email: "a@example.com", password: false },
          { email: "a@example.com", password: "" },
        ],
      ],
      ["/api/auth/sign-up", [{}, { email: [], password: "validpass" }]],
      ["/api/auth/oauth", [{}, { provider: 42 }, { provider: "apple" }]],
      ["/api/auth/email/update", [{}, { email: "bad" }]],
      ["/api/auth/name/update", [{}, { fullName: 42 }]],
      [
        "/api/billing/checkout",
        [
          {},
          { priceId: 42 },
          { priceId: "invalid" },
          { priceId: "price_valid", redirectPath: false },
          { priceId: "price_valid", e2eRunId: 42 },
          { tierId: "tier-individual", provider: "unknown" },
          { priceId: "price_valid", provider: "stripe" },
          { tierId: "tier-individual", provider: "stripe", mode: "live" },
          { tierId: "tier-individual", amount: 1 },
          { tierId: "tier-individual", userId: "another-user" },
          { tierId: "tier-pro" },
          { tierId: "tier-pro", billingPeriod: "weekly" },
          { tierId: "tier-pro", billingPeriod: "monthly", provider: "unknown" },
          { tierId: "unknown" },
        ],
      ],
      ["/api/billing/portal", [{ currentPath: 42 }, { target: "cus_foreign" }]],
    ];
    try {
      for (const [path, inputs] of cases) {
        for (const body of [
          "{broken credentials",
          ...[null, [], ...inputs].map((value) => JSON.stringify(value)),
        ]) {
          const before = countCalls();
          const response = await apiApp.request(
            new Request(`https://example.com${path}`, {
              method: "POST",
              body,
              headers: {
                "content-type": "application/json",
                origin: "https://example.com",
              },
            }),
          );
          expect(response.status).toBe(400);
          expect(await response.json()).toEqual({
            ok: false,
            error: "invalid_request",
            message: "Invalid request.",
          });
          expect(countCalls()).toBe(before);
        }
      }
      const billingIntents = [
        [
          "/api/billing/checkout",
          {
            priceId: getStripeSubscriptionOffer(
              subscriptionTiers[1].id,
              "monthly",
            ).priceId,
          },
        ],
        ["/api/billing/checkout", { tierId: "tier-individual" }],
        [
          "/api/billing/checkout",
          { tierId: "tier-pro", billingPeriod: "monthly" },
        ],
        ["/api/billing/portal", { target: "stripe:customer" }],
      ] as const;
      const rejectedHeaders: Record<string, string>[] = [
        {
          "content-type": "application/json",
          origin: "https://attacker.example",
        },
        { "content-type": "application/json" },
        { "content-type": "text/plain", origin: "https://example.com" },
        {
          "content-type": "application/json",
          origin: "https://example.com",
          "sec-fetch-site": "cross-site",
        },
      ];
      for (const [path, intent] of billingIntents) {
        for (const headers of rejectedHeaders) {
          const before = countCalls();
          const response = await apiApp.request(
            new Request(`https://example.com${path}`, {
              method: "POST",
              headers,
              body: JSON.stringify(intent),
            }),
          );
          expect(response.status).toBe(403);
          expect(countCalls()).toBe(before);
        }
      }
    } finally {
      checkoutLifetime.mockRestore();
    }
  });

  test("rejects missing and invalid Stripe signatures before event processing", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_route";
    const { apiApp } = await import("../api/app");
    const before = handleStripeWebhookEvent.mock.calls.length;
    const missing = await apiApp.request("/api/webhooks/stripe", {
      method: "POST",
      body: "raw",
    });
    expect(missing.status).toBe(400);
    constructEvent.mockImplementationOnce(() => {
      throw new Error("Signature rejected");
    });
    const invalid = await apiApp.request("/api/webhooks/stripe", {
      method: "POST",
      body: "raw",
      headers: { "stripe-signature": "invalid" },
    });
    expect(invalid.status).toBe(400);
    expect(handleStripeWebhookEvent.mock.calls.length).toBe(before);
  });

  test("rejects cross-origin account mutations before service work", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const { apiApp } = await import("../api/app");
    const request = jsonRequest("/api/auth/name/update", {
      fullName: "Changed by attacker",
    });
    const emailCallCount = updateEmail.mock.calls.length;
    const nameCallCount = updateName.mock.calls.length;
    request.headers.set("origin", "https://attacker.example");
    request.headers.set("sec-fetch-site", "cross-site");

    const response = await apiApp.request(request);

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "account_mutation_denied",
      message: "Account mutation denied.",
      ok: false,
    });
    expect(updateName.mock.calls).toHaveLength(nameCallCount);
    expect(updateEmail.mock.calls).toHaveLength(emailCallCount);
  });

  test("preserves billing inputs and user-private response headers", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com";
    const checkoutLifetime = await createLifetimeCheckoutSpy();
    const { apiApp } = await import("../api/app");

    try {
      const checkoutRequest = jsonRequest("/api/billing/checkout", {
        e2eRunId: "run-route",
        priceId: getStripeSubscriptionOffer(subscriptionTiers[1].id, "monthly")
          .priceId,
        redirectPath: "/dashboard",
      });
      checkoutRequest.headers.set("origin", "https://example.com");
      const checkout = await apiApp.request(checkoutRequest);
      const portalRequest = jsonRequest("/api/billing/portal", {
        target: "stripe:subscription:sub_route",
        currentPath: "https://attacker.example",
      });
      portalRequest.headers.set("origin", "https://example.com");
      const portal = await apiApp.request(portalRequest);
      const status = await apiApp.request("/api/user/status");
      const subscription = await apiApp.request("/api/user/subscription");

      expect(checkout.status).toBe(200);
      expect(portal.status).toBe(200);
      expect(checkoutWithStripe.mock.calls.at(-1)).toEqual([
        getStripeSubscriptionOffer(subscriptionTiers[1].id, "monthly").priceId,
        "/dashboard",
        { e2eRunId: "run-route" },
      ]);
      expect(createOwnedBillingPortal.mock.calls.at(-1)).toEqual([
        "stripe:subscription:sub_route",
      ]);

      const lifetimeRequest = jsonRequest("/api/billing/checkout", {
        tierId: "tier-individual",
        e2eRunId: "lifetime-route",
        provider: "polar",
      });
      lifetimeRequest.headers.set("origin", "https://example.com");
      expect((await apiApp.request(lifetimeRequest)).status).toBe(200);
      expect(checkoutLifetime.mock.calls.at(-1)).toEqual([
        "tier-individual",
        "lifetime-route",
        "polar",
      ]);
      const recurringRequest = jsonRequest("/api/billing/checkout", {
        tierId: "tier-pro",
        billingPeriod: "monthly",
        e2eRunId: "subscription-route",
        provider: "stripe",
      });
      recurringRequest.headers.set("origin", "https://example.com");
      expect((await apiApp.request(recurringRequest)).status).toBe(200);
      expect(checkoutSubscription.mock.calls.at(-1)).toEqual([
        "tier-pro",
        "monthly",
        "subscription-route",
        "stripe",
      ]);

      for (const response of [status, subscription]) {
        expect(response.status).toBe(200);
        expect(response.headers.get("cache-control")).toBe(
          "private, no-store, no-cache, max-age=0, must-revalidate",
        );
        expect(response.headers.get("vary")).toBe("Cookie");
      }
    } finally {
      checkoutLifetime.mockRestore();
    }
  });

  test("passes the exact raw Stripe body to signature verification", async () => {
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_route";
    const { apiApp } = await import("../api/app");
    const rawBody = '{"id":"evt_raw_body", "spacing":"kept\\nexact"}';
    const response = await apiApp.request(
      new Request("https://example.com/api/webhooks/stripe", {
        body: rawBody,
        headers: { "stripe-signature": "sig_route" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(constructEvent.mock.calls.at(-1)).toEqual([
      rawBody,
      "sig_route",
      "whsec_route",
    ]);
    expect(handleStripeWebhookEvent.mock.calls.at(-1)?.[0]).toEqual({
      body: rawBody,
      id: "evt_raw_body",
      secret: "whsec_route",
      signature: "sig_route",
      type: "test.event",
    });
  });

  test("keeps native search errors intact and does not expose an AI chat route", async () => {
    const { apiApp } = await import("../api/app");

    searchResponse = new Response("native-search-error", {
      headers: { "X-Search-Owner": "fumadocs" },
      status: 503,
    });
    const search = await apiApp.request("/api/search");
    const chat = await apiApp.request("/api/chat", { method: "POST" });

    expect(search.status).toBe(503);
    expect(search.headers.get("x-search-owner")).toBe("fumadocs");
    expect(await search.text()).toBe("native-search-error");
    expect(chat.status).toBe(404);
  });

  test("keeps the checkout identifier out of production health", async () => {
    const { apiApp } = await import("../api/app");
    const env = process.env as Record<string, string | undefined>;
    const saved = env.NODE_ENV;
    try {
      env.NODE_ENV = "production";
      const body = (await (await apiApp.request("/api/health")).json()) as Record<string, unknown>;
      expect(body.status).toBe("ok");
      expect("checkoutId" in body).toBe(false);
    } finally {
      if (saved === undefined) delete env.NODE_ENV;
      else env.NODE_ENV = saved;
    }
  });

  test("reports the configured billing mode without exposing credentials", async () => {
    const { apiApp } = await import("../api/app");
    const keys = ["PAYMENT_PROVIDER", "NEXT_PUBLIC_STRIPE_MODE", "STRIPE_SECRET_KEY", "STRIPE_SECRET_KEY_LIVE", "POLAR_ENVIRONMENT"] as const;
    const original = Object.fromEntries(keys.map((key) => [key, process.env[key]]));
    try {
      for (const [env, expected] of [
        [{ NEXT_PUBLIC_STRIPE_MODE: "test", STRIPE_SECRET_KEY: "sk_test_example" }, "test"],
        [{ NEXT_PUBLIC_STRIPE_MODE: "live", STRIPE_SECRET_KEY_LIVE: "sk_live_example" }, "live"],
        [{ PAYMENT_PROVIDER: "polar", POLAR_ENVIRONMENT: "sandbox" }, "test"],
        [{ PAYMENT_PROVIDER: "polar", POLAR_ENVIRONMENT: "production" }, "live"],
        [{ PAYMENT_PROVIDER: "polar" }, "test"],
        [{ NEXT_PUBLIC_STRIPE_MODE: "test", STRIPE_SECRET_KEY: "sk_live_example" }, "unknown"],
        [{ NEXT_PUBLIC_STRIPE_MODE: "live", STRIPE_SECRET_KEY: "sk_test_example" }, "unknown"],
        [{ NEXT_PUBLIC_STRIPE_MODE: "other", STRIPE_SECRET_KEY: "sk_test_example" }, "unknown"],
        [{}, "unknown"],
      ] as Array<[Record<string, string>, string]>) {
        for (const key of keys) delete process.env[key];
        Object.assign(process.env, env);
        const response = await apiApp.request("/api/health");
        const body = await response.text();
        expect(response.status).toBe(200);
        expect(JSON.parse(body).billing).toBe(expected);
        expect(body).not.toContain("sk_test_example");
        expect(body).not.toContain("sk_live_example");
      }
    } finally {
      for (const key of keys) {
        if (original[key] === undefined) delete process.env[key];
        else process.env[key] = original[key];
      }
    }
  });

  test("keeps the health and test-capture contracts on Hono", async () => {
    delete process.env.EMAIL_DELIVERY_MODE;
    delete process.env.TEST_EMAIL_CAPTURE_TOKEN;
    const { apiApp } = await import("../api/app");
    const health = await apiApp.request("/api/health");
    const capture = await apiApp.request(
      "/api/testing/email-captures/onboarding",
    );
    const healthBody = (await health.json()) as Record<string, unknown>;

    expect(health.status).toBe(200);
    expect(healthBody.runtimeContract).toBe("coremvp-tanstack-start-local-e2e-v1");
    expect(healthBody.status).toBe("ok");
    expect(healthBody.template).toBe("coremvp-tanstack-start");
    expect(
      typeof healthBody.checkoutId === "string" &&
        healthBody.checkoutId.length === 16,
    ).toBe(true);
    expect(capture.status).toBe(404);
    expect(await capture.json()).toEqual({
      message: "Test email capture is disabled",
      ok: false,
    });
  });

});
