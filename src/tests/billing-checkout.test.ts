import { afterEach, describe, expect, mock, test } from "bun:test";
import { lifetimeTiers, subscriptionTiers } from "../config/pricing.config";

import {
  getStripeLifetimeOffer,
  getStripeSubscriptionOffer,
} from "../config/stripe-catalog";
const lifetimePriceId = getStripeLifetimeOffer(lifetimeTiers[0].id).priceId;
const recurringPriceId = getStripeSubscriptionOffer(
  subscriptionTiers[1].id,
  "monthly",
).priceId;

mock.module("@tanstack/react-start/server-only", () => ({}));

type MockFn = {
  (...args: unknown[]): unknown;
  mock: { calls: unknown[][] };
  mockImplementation: (
    implementation: (...args: unknown[]) => unknown,
  ) => MockFn;
  mockReset: () => void;
  mockResolvedValue: (value: unknown) => MockFn;
};

const createMock = mock as unknown as (
  implementation?: (...args: unknown[]) => unknown,
) => MockFn;

type CheckoutMocks = {
  authGetUser: MockFn;
  customersCreate: MockFn;
  customersList: MockFn;
  customersRetrieve: MockFn;
  createOrUpdateCustomer: MockFn;
  findCustomerByUserId: MockFn;
  findPriceById: MockFn;
  pricesRetrieve: MockFn;
  productsRetrieve: MockFn;
  sessionsCreate: MockFn;
  sessionsUpdate: MockFn;
  upsertPrice: MockFn;
  upsertProduct: MockFn;
};

const getMocks = (): CheckoutMocks => {
  const globalWithMocks = globalThis as typeof globalThis & {
    __nextjsBillingCheckoutMocks?: CheckoutMocks;
  };

  globalWithMocks.__nextjsBillingCheckoutMocks ??= {
    authGetUser: createMock(),
    customersCreate: createMock(),
    customersList: createMock(),
    customersRetrieve: createMock(),
    createOrUpdateCustomer: createMock(),
    findCustomerByUserId: createMock(),
    findPriceById: createMock(),
    pricesRetrieve: createMock(),
    productsRetrieve: createMock(),
    sessionsCreate: createMock(),
    sessionsUpdate: createMock(),
    upsertPrice: createMock(),
    upsertProduct: createMock(),
  };

  return globalWithMocks.__nextjsBillingCheckoutMocks;
};

mock.module("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: getMocks().authGetUser,
    },
  }),
}));

mock.module("@/lib/db/repositories/billing.repository", () => ({
  BillingRepository: {
    findCustomerByUserId: getMocks().findCustomerByUserId,
    findPriceById: getMocks().findPriceById,
    upsertCustomer: getMocks().createOrUpdateCustomer,
    upsertPrice: getMocks().upsertPrice,
    upsertProduct: getMocks().upsertProduct,
  },
}));

mock.module("@/lib/db/repositories/user.repository", () => ({
  UserRepository: {
    updateBillingDetails: createMock(),
  },
}));

mock.module("@/utils/stripe/config", () => ({
  stripe: {
    checkout: {
      sessions: {
        create: getMocks().sessionsCreate,
        update: getMocks().sessionsUpdate,
      },
    },
    customers: {
      create: getMocks().customersCreate,
      list: getMocks().customersList,
      retrieve: getMocks().customersRetrieve,
    },
    prices: {
      retrieve: getMocks().pricesRetrieve,
    },
    products: {
      retrieve: getMocks().productsRetrieve,
    },
  },
}));

const mocks = getMocks();
const polarProductGet = mock();
const polarCheckoutCreate = mock();
const polarBindingCreate = mock();
mock.module("@/lib/polar/client", () => ({
  getPolar: () => ({
    products: { get: polarProductGet },
    checkouts: { create: polarCheckoutCreate },
  }),
}));
mock.module("@/lib/db/repositories/polar.repository", () => ({
  PolarRepository: {
    createCheckout: polarBindingCreate,
    listPurchases: async () => [],
  },
}));
mock.module("@/lib/db/repositories/polar-subscription.repository", () => ({
  PolarSubscriptionRepository: { listByUserId: async () => [] },
}));
const ORIGINAL_ENV = { ...process.env };

const resetMocks = () => {
  for (const item of Object.values(mocks)) {
    item.mockReset();
  }

  for (const key of Object.keys(process.env)) if (!(key in ORIGINAL_ENV)) delete process.env[key];
  Object.assign(process.env, ORIGINAL_ENV);
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
  mocks.authGetUser.mockResolvedValue({
    data: { user: null },
    error: new Error("not signed in"),
  });
  mocks.sessionsCreate.mockResolvedValue({
    id: "cs_test",
    url: "https://checkout.stripe.com/c/pay/cs_test",
  });
  mocks.sessionsUpdate.mockResolvedValue({ id: "cs_test" });
  mocks.customersCreate.mockResolvedValue({ id: "cus_created" });
  mocks.customersList.mockResolvedValue({ data: [] });
  mocks.customersRetrieve.mockResolvedValue({ id: "cus_existing" });
  mocks.createOrUpdateCustomer.mockResolvedValue({
    stripeCustomerId: "cus_created",
  });
  mocks.findCustomerByUserId.mockResolvedValue(null);
};

afterEach(() => {
  resetMocks();
});

describe("billing checkout session creation", () => {
  test("unsafe demo configuration rejects every checkout intent before provider or catalog effects", async () => {
    const {
      checkoutLifetime,
      checkoutSubscription,
      isStripeCheckoutAllowed,
      getPricingCheckoutOptions,
    } = await import("../services/billing/checkout");
    for (const overrides of [
      { NEXT_PUBLIC_STRIPE_MODE: "live" },
      { POLAR_ENVIRONMENT: "production" },
      { STRIPE_SECRET_KEY: "sk_live_unit" },
      { STRIPE_SECRET_KEY: "" },
    ]) {
      resetMocks();
      process.env.DEMO_BILLING_PROVIDER_SELECTOR = "true";
      process.env.NEXT_PUBLIC_STRIPE_MODE = "test";
      process.env.POLAR_ENVIRONMENT = "sandbox";
      process.env.STRIPE_SECRET_KEY = "sk_test_unit";
      Object.assign(process.env, overrides);
      const beforePolar = polarProductGet.mock.calls.length;
      for (const provider of [undefined, "stripe", "polar"]) {
        expect(
          (await checkoutLifetime("tier-individual", undefined, provider))
            .errorRedirect,
        ).toBeDefined();
        expect(
          (
            await checkoutSubscription(
              "tier-pro",
              "monthly",
              undefined,
              provider,
            )
          ).errorRedirect,
        ).toBeDefined();
      }
      expect(isStripeCheckoutAllowed(lifetimePriceId)).toBe(false);
      expect(
        getPricingCheckoutOptions("lifetime", "polar").availableOffers,
      ).toEqual([]);
      expect(
        Object.values(mocks).flatMap((item) => item.mock.calls),
      ).toHaveLength(0);
      expect(polarProductGet.mock.calls.length).toBe(beforePolar);
    }
  });

  test("demo selection pairs provider-specific availability and never falls back for an unmapped offer", async () => {
    resetMocks();
    process.env.DEMO_BILLING_PROVIDER_SELECTOR = "true";
    process.env.NEXT_PUBLIC_STRIPE_MODE = "test";
    process.env.POLAR_ENVIRONMENT = "sandbox";
    process.env.STRIPE_SECRET_KEY = "sk_test_unit";
    process.env.PAYMENT_PROVIDER = "polar";
    delete process.env.POLAR_TEAM_PRODUCT_ID;
    const { checkoutLifetime, getPricingCheckoutOptions } = await import(
      "../services/billing/checkout"
    );
    const stripe = getPricingCheckoutOptions("lifetime", "stripe");
    expect(stripe.provider).toBe("stripe");
    expect(stripe.demoSelectorEnabled).toBe(true);
    expect(stripe.availableOffers).toContain("tier-individual");
    const polar = getPricingCheckoutOptions("lifetime", "polar");
    expect(polar.provider).toBe("polar");
    expect(polar.availableOffers).not.toContain("tier-enterprise");
    expect(
      (await checkoutLifetime("tier-enterprise", undefined, "polar"))
        .errorRedirect,
    ).toBeDefined();
    expect(mocks.sessionsCreate.mock.calls).toHaveLength(0);
    mocks.findPriceById.mockResolvedValue({
      id: lifetimePriceId,
      type: "one_time",
      trialPeriodDays: 0,
    });
    expect(
      (await checkoutLifetime("tier-individual", undefined, "stripe"))
        .sessionId,
    ).toBe("cs_test");
    process.env.DEMO_BILLING_PROVIDER_SELECTOR = "false";
    expect(getPricingCheckoutOptions("lifetime", "stripe").provider).toBe(
      "polar",
    );
    const before = mocks.sessionsCreate.mock.calls.length;
    expect(
      (await checkoutLifetime("tier-individual", undefined, "stripe"))
        .errorRedirect,
    ).toBeDefined();
    expect(mocks.sessionsCreate.mock.calls.length).toBe(before);
  });

  test("neutral recurring checkout rejects anonymous or email-less Stripe buyers before effects", async () => {
    const { checkoutSubscription } = await import(
      "../services/billing/checkout"
    );
    for (const user of [
      {
        id: "anonymous_buyer",
        email: "anonymous@example.test",
        is_anonymous: true,
      },
      { id: "email_less_buyer", is_anonymous: false },
    ]) {
      resetMocks();
      process.env.PAYMENT_PROVIDER = "stripe";
      mocks.authGetUser.mockResolvedValue({ data: { user }, error: null });
      mocks.findPriceById.mockResolvedValue({
        id: recurringPriceId,
        type: "recurring",
        trialPeriodDays: 0,
      });
      const result = await checkoutSubscription("tier-pro", "monthly");
      expect(result.errorRedirect).toBeDefined();
      expect(mocks.sessionsCreate.mock.calls.length).toBe(0);
      expect(mocks.customersCreate.mock.calls.length).toBe(0);
      expect(mocks.createOrUpdateCustomer.mock.calls.length).toBe(0);
    }
    resetMocks();
    process.env.PAYMENT_PROVIDER = "stripe";
    mocks.authGetUser.mockResolvedValue({
      data: {
        user: {
          id: "signed_in_buyer",
          email: "subscriber@example.test",
          is_anonymous: false,
        },
      },
      error: null,
    });
    mocks.findPriceById.mockResolvedValue({
      id: recurringPriceId,
      type: "recurring",
      trialPeriodDays: 0,
    });
    expect((await checkoutSubscription("tier-pro", "monthly")).sessionId).toBe(
      "cs_test",
    );
  });
  test("Stripe live needs only the sold offer and never falls back for an absent or invalid offer", async () => {
    resetMocks();
    process.env.PAYMENT_PROVIDER = "stripe";
    process.env.NEXT_PUBLIC_STRIPE_MODE = "live";
    for (const name of Object.keys(process.env))
      if (
        name.startsWith("NEXT_PUBLIC_STRIPE_") &&
        name !== "NEXT_PUBLIC_STRIPE_MODE"
      )
        delete process.env[name];
    delete process.env.POLAR_ACCESS_TOKEN;
    delete process.env.POLAR_WEBHOOK_SECRET;
    process.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID = lifetimePriceId;
    mocks.findPriceById.mockResolvedValue({
      id: lifetimePriceId,
      type: "one_time",
      trialPeriodDays: 0,
    });
    const {
      checkoutLifetime,
      checkoutSubscription,
      getLifetimeCheckoutAvailability,
      getSubscriptionCheckoutAvailability,
      isStripeCheckoutAllowed,
    } = await import("../services/billing/checkout");
    expect(getLifetimeCheckoutAvailability()).toEqual(["tier-individual"]);
    expect(getSubscriptionCheckoutAvailability()).toEqual([]);
    expect(isStripeCheckoutAllowed(lifetimePriceId)).toBe(true);
    expect((await checkoutLifetime("tier-individual")).sessionId).toBe(
      "cs_test",
    );
    const calls = mocks.sessionsCreate.mock.calls.length;
    expect(
      (await checkoutLifetime("tier-enterprise")).errorRedirect,
    ).toBeDefined();
    expect(
      (await checkoutSubscription("tier-pro", "monthly")).errorRedirect,
    ).toBeDefined();
    process.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID = "prod_wrong";
    expect(
      (await checkoutLifetime("tier-individual")).errorRedirect,
    ).toBeDefined();
    expect(mocks.sessionsCreate.mock.calls.length).toBe(calls);
    expect(polarCheckoutCreate.mock.calls.length).toBe(0);
  });
  test("selects an approved Polar lifetime offer on the server and persists its buyer binding", async () => {
    resetMocks();
    process.env.PAYMENT_PROVIDER = "polar";
    process.env.POLAR_ENVIRONMENT = "sandbox";
    process.env.POLAR_WEBHOOK_SECRET = "whsec_unit_checkout";
    const organizationId = "22222222-2222-4222-8222-222222222222";
    const productId = "33333333-3333-4333-8333-333333333333";
    const priceId = "44444444-4444-4444-8444-444444444444";
    const checkoutId = "11111111-1111-4111-8111-111111111111";
    process.env.POLAR_ORGANIZATION_ID = organizationId;
    process.env.POLAR_INDIVIDUAL_PRODUCT_ID = productId;
    const price = {
      id: priceId,
      product_id: productId,
      source: "catalog",
      amount_type: "fixed",
      price_currency: "usd",
      price_amount: 29900,
      is_archived: false,
    };
    polarProductGet.mockResolvedValue({
      id: productId,
      organization_id: organizationId,
      is_recurring: false,
      is_archived: false,
      prices: [price],
    });
    polarCheckoutCreate.mockResolvedValue({
      id: checkoutId,
      organization_id: organizationId,
      product_id: productId,
      product_price_id: priceId,
      product_price: price,
      product: { id: productId, is_recurring: false },
      status: "open",
      amount: 29900,
      discount_amount: 0,
      net_amount: 29900,
      tax_amount: null,
      tax_behavior: null,
      total_amount: 29900,
      currency: "usd",
      customer_id: null,
      customer_email: null,
      external_customer_id: null,
      subscription_id: null,
      url: `https://sandbox.polar.sh/checkout/${checkoutId}`,
    });
    polarBindingCreate.mockResolvedValue(undefined);
    const { checkoutLifetime, isStripeCheckoutAllowed } = await import(
      "../services/billing/checkout"
    );
    const result = await checkoutLifetime(
      lifetimeTiers[0].id,
      "sandbox-checkout",
    );
    expect(result.sessionId).toBe(checkoutId);
    expect(polarCheckoutCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        products: [productId],
        allow_discount_codes: true,
      }),
    );
    expect(polarBindingCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        checkoutId,
        productId,
        priceId,
        guest: true,
        userId: null,
      }),
    );
    expect(mocks.sessionsCreate.mock.calls).toHaveLength(0);
    expect(isStripeCheckoutAllowed(lifetimePriceId)).toBe(false);
    expect(isStripeCheckoutAllowed(recurringPriceId)).toBe(false);
    polarProductGet.mockResolvedValue({
      organization_id: organizationId,
      is_recurring: true,
      is_archived: false,
      prices: [price],
    });
    expect(
      (await checkoutLifetime(lifetimeTiers[0].id)).errorRedirect,
    ).toBeDefined();
    expect(polarBindingCreate).toHaveBeenCalledTimes(1);
    const callsBeforeMissingSecret = polarProductGet.mock.calls.length;
    delete process.env.POLAR_WEBHOOK_SECRET;
    expect(
      (await checkoutLifetime(lifetimeTiers[0].id)).errorRedirect,
    ).toBeDefined();
    expect(polarProductGet.mock.calls.length).toBe(callsBeforeMissingSecret);
  });
  test("rejects unapproved or empty price IDs before catalog or Stripe calls", async () => {
    const { checkoutWithStripe } = await import("../services/billing/service");

    for (const priceId of ["price_unapproved", "", " "]) {
      resetMocks();
      const result = await checkoutWithStripe(priceId, "/account");

      expect(result.errorRedirect?.includes("Could%20not%20find")).toBe(true);
      expect(mocks.findPriceById.mock.calls.length).toBe(0);
      expect(mocks.pricesRetrieve.mock.calls.length).toBe(0);
      expect(mocks.sessionsCreate.mock.calls.length).toBe(0);
    }
  });

  test("rejects catalog type mismatches for approved lifetime prices", async () => {
    resetMocks();
    mocks.findPriceById.mockResolvedValue({
      id: lifetimePriceId,
      trialPeriodDays: 0,
      type: "recurring",
    });
    const { checkoutWithStripe } = await import("../services/billing/service");

    const result = await checkoutWithStripe(lifetimePriceId, "/account");

    expect(result.errorRedirect?.includes("Could%20not%20find")).toBe(true);
    expect(mocks.sessionsCreate.mock.calls.length).toBe(0);
    expect(mocks.findPriceById.mock.calls[0]?.[0]).toBe(lifetimePriceId);
  });

  test("creates payment-mode checkout with approved lifetime metadata", async () => {
    resetMocks();
    mocks.findPriceById.mockResolvedValue({
      id: lifetimePriceId,
      trialPeriodDays: 0,
      type: "one_time",
    });
    const { checkoutWithStripe } = await import("../services/billing/service");

    const result = await checkoutWithStripe(
      lifetimePriceId,
      "/checkout/success",
      { e2eRunId: "local-lifetime-run" },
    );

    expect(result).toEqual({
      checkoutUrl: "https://checkout.stripe.com/c/pay/cs_test",
      sessionId: "cs_test",
    });
    const checkoutParams = mocks.sessionsCreate.mock.calls[0]?.[0] as {
      customer_creation?: string;
      metadata?: Record<string, string>;
      mode?: string;
      line_items?: { price: string; quantity: number }[];
      success_url?: string;
    };
    expect(checkoutParams.customer_creation).toBe("always");
    expect(checkoutParams.metadata).toEqual({
      purchaseEmailContract: "immediate-v1",
      checkoutMode: "payment",
      e2eRunId: "local-lifetime-run",
      priceId: lifetimePriceId,
    });
    expect(checkoutParams.mode).toBe("payment");
    expect(checkoutParams.line_items).toEqual([
      { price: lifetimePriceId, quantity: 1 },
    ]);
    expect(checkoutParams.success_url).toBe(
      "https://app.example.com/checkout/success?session_id={CHECKOUT_SESSION_ID}",
    );
    expect(mocks.sessionsUpdate.mock.calls[0]?.[0]).toBe("cs_test");
    expect(mocks.sessionsUpdate.mock.calls[0]?.[1]).toEqual({
      metadata: {
        purchaseEmailContract: "immediate-v1",
        checkoutMode: "payment",
        checkoutSessionId: "cs_test",
        e2eRunId: "local-lifetime-run",
        priceId: lifetimePriceId,
      },
    });
  });

  test("rejects subscription-mode checkout when the user is not signed in", async () => {
    resetMocks();
    mocks.findPriceById.mockResolvedValue({
      id: recurringPriceId,
      trialPeriodDays: 0,
      type: "recurring",
    });
    const { checkoutWithStripe } = await import("../services/billing/service");

    const result = await checkoutWithStripe(
      recurringPriceId,
      "/checkout/success",
    );

    expect(result.errorRedirect?.includes("Sign%20in")).toBe(true);
    expect(mocks.sessionsCreate.mock.calls.length).toBe(0);
    expect(mocks.createOrUpdateCustomer.mock.calls.length).toBe(0);
  });

  test("creates subscription-mode checkout for signed-in users with approved recurring prices", async () => {
    resetMocks();
    mocks.authGetUser.mockResolvedValue({
      data: {
        user: {
          email: "subscriber@example.com",
          id: "user_subscription",
        },
      },
      error: null,
    });
    mocks.findPriceById.mockResolvedValue({
      id: recurringPriceId,
      trialPeriodDays: 0,
      type: "recurring",
    });
    const { checkoutWithStripe } = await import("../services/billing/service");

    const result = await checkoutWithStripe(
      recurringPriceId,
      "/checkout/success",
    );

    expect(result.sessionId).toBe("cs_test");
    const checkoutParams = mocks.sessionsCreate.mock.calls[0]?.[0] as {
      client_reference_id?: string;
      customer?: string;
      customer_creation?: string;
      metadata?: Record<string, string>;
      mode?: string;
      line_items?: { price: string; quantity: number }[];
    };
    expect(checkoutParams.metadata).toEqual({
      purchaseEmailContract: "immediate-v1",
      checkoutMode: "subscription",
      priceId: recurringPriceId,
      userId: "user_subscription",
    });
    expect(checkoutParams.client_reference_id).toBe("user_subscription");
    expect(checkoutParams.customer).toBe("cus_created");
    expect(checkoutParams.mode).toBe("subscription");
    expect(checkoutParams.line_items).toEqual([
      { price: recurringPriceId, quantity: 1 },
    ]);
    expect("customer_creation" in checkoutParams).toBe(false);
    expect(mocks.customersCreate.mock.calls[0]?.[0]).toEqual({
      email: "subscriber@example.com",
      metadata: { supabaseUUID: "user_subscription" },
    });
    expect(mocks.createOrUpdateCustomer.mock.calls[0]?.[0]).toEqual({
      stripeCustomerId: "cus_created",
      userId: "user_subscription",
    });
  });
});

const createStripePrice = () =>
  ({
    id: "price_ordering_race",
    active: true,
    currency: "usd",
    product: "prod_ordering_race",
    recurring: null,
    type: "one_time",
    unit_amount: 29900,
  }) as unknown as import("stripe").Stripe.Price;

const createStripeProduct = () =>
  ({
    id: "prod_ordering_race",
    active: true,
    deleted: false,
    description: "Ordering race product",
    images: [],
    metadata: {},
    name: "Ordering Race",
  }) as unknown as import("stripe").Stripe.Product;

const createPriceProductForeignKeyError = (constraintName: string | null) => {
  const error = new Error('Failed query: insert into "prices" ...');
  (
    error as Error & {
      cause?: {
        code: string;
        constraint_name?: string;
      };
    }
  ).cause = {
    code: "23503",
    ...(constraintName ? { constraint_name: constraintName } : {}),
  };
  return error;
};

describe("billing catalog webhook price repair", () => {
  test("repairs a missing parent product FK before retrying the price upsert", async () => {
    resetMocks();
    const foreignKeyError = createPriceProductForeignKeyError(
      "prices_product_id_fkey",
    );
    let priceUpsertAttempts = 0;
    mocks.productsRetrieve.mockResolvedValue(createStripeProduct());
    mocks.upsertPrice.mockImplementation(async () => {
      priceUpsertAttempts += 1;
      if (priceUpsertAttempts === 1) {
        throw foreignKeyError;
      }

      return { id: "price_ordering_race" };
    });
    mocks.upsertProduct.mockResolvedValue({ id: "prod_ordering_race" });
    const { upsertPriceRecord } = await import("../services/billing/service");

    await upsertPriceRecord(createStripePrice());

    expect(priceUpsertAttempts).toBe(2);
    expect(mocks.productsRetrieve.mock.calls).toEqual([["prod_ordering_race"]]);
    expect(mocks.upsertProduct.mock.calls.length).toBe(1);
    expect(mocks.upsertPrice.mock.calls.length).toBe(2);
  });

  test("does not repair unrelated FK violations", async () => {
    resetMocks();
    const unrelatedForeignKeyError = createPriceProductForeignKeyError(
      "customers_user_id_fkey",
    );
    mocks.upsertPrice.mockImplementation(async () => {
      throw unrelatedForeignKeyError;
    });
    const { upsertPriceRecord } = await import("../services/billing/service");

    let thrown: unknown;
    try {
      await upsertPriceRecord(createStripePrice());
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBe(unrelatedForeignKeyError);
    expect(mocks.productsRetrieve.mock.calls.length).toBe(0);
    expect(mocks.upsertProduct.mock.calls.length).toBe(0);
    expect(mocks.upsertPrice.mock.calls.length).toBe(1);
  });

  test("does not repair non-FK database failures", async () => {
    resetMocks();
    const databaseError = new Error("connection terminated");
    mocks.upsertPrice.mockImplementation(async () => {
      throw databaseError;
    });
    const { upsertPriceRecord } = await import("../services/billing/service");

    let thrown: unknown;
    try {
      await upsertPriceRecord(createStripePrice());
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBe(databaseError);
    expect(mocks.productsRetrieve.mock.calls.length).toBe(0);
    expect(mocks.upsertProduct.mock.calls.length).toBe(0);
    expect(mocks.upsertPrice.mock.calls.length).toBe(1);
  });

  test("stops before another product fetch after the retry bound is exhausted", async () => {
    resetMocks();
    const foreignKeyError = createPriceProductForeignKeyError(
      "prices_product_id_products_id_fk",
    );
    mocks.upsertPrice.mockImplementation(async () => {
      throw foreignKeyError;
    });
    const { upsertPriceRecord } = await import("../services/billing/service");

    let thrown: unknown;
    try {
      await upsertPriceRecord(createStripePrice(), 3, 3);
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).toContain(
      "Price insert/update failed after 3 retries",
    );
    expect(mocks.productsRetrieve.mock.calls.length).toBe(0);
    expect(mocks.upsertProduct.mock.calls.length).toBe(0);
    expect(mocks.upsertPrice.mock.calls.length).toBe(1);
  });
});
