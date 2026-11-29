import { afterEach, expect, mock, test } from "bun:test";

mock.module("@tanstack/react-start/server-only", () => ({}));
const originalEnv = { ...process.env };
afterEach(() => {
  for (const key of Object.keys(process.env)) if (!(key in originalEnv)) delete process.env[key];
  Object.assign(process.env, originalEnv);
});

const { resolveCheckoutProvider, isDemoBillingProviderSelectorEnabled } =
  await import("../config/payments");

function configureDemo() {
  process.env.DEMO_BILLING_PROVIDER_SELECTOR = "true";
  process.env.PAYMENT_PROVIDER = "polar";
  process.env.NEXT_PUBLIC_STRIPE_MODE = "test";
  process.env.STRIPE_SECRET_KEY = "sk_test_demo_unit";
  process.env.POLAR_ENVIRONMENT = "sandbox";
}

test("ordinary deployments keep their server-selected provider and reject all overrides", () => {
  delete process.env.DEMO_BILLING_PROVIDER_SELECTOR;
  process.env.NEXT_PUBLIC_STRIPE_MODE = "live";
  process.env.POLAR_ENVIRONMENT = "production";
  delete process.env.STRIPE_SECRET_KEY;
  for (const provider of ["stripe", "polar"] as const) {
    process.env.PAYMENT_PROVIDER = provider;
    expect(resolveCheckoutProvider()).toBe(provider);
    for (const requested of ["stripe", "polar", "unknown", null])
      expect(() => resolveCheckoutProvider(requested)).toThrow();
  }
  expect(isDemoBillingProviderSelectorEnabled()).toBe(false);
});

test("the explicit test demo accepts either provider while keeping the configured default", () => {
  configureDemo();
  expect(isDemoBillingProviderSelectorEnabled()).toBe(true);
  expect(resolveCheckoutProvider()).toBe("polar");
  expect(resolveCheckoutProvider("stripe")).toBe("stripe");
  expect(resolveCheckoutProvider("polar")).toBe("polar");
  process.env.STRIPE_SECRET_KEY = "rk_test_demo_unit";
  expect(resolveCheckoutProvider("stripe")).toBe("stripe");
  for (const requested of [
    "production",
    "live",
    "unknown",
    "",
    null,
    ["stripe"],
    {},
  ])
    expect(() => resolveCheckoutProvider(requested)).toThrow();
});

test("unsafe demo modes and credentials block explicit and omitted provider selection", () => {
  const cases = [
    ["NEXT_PUBLIC_STRIPE_MODE", "live"],
    ["NEXT_PUBLIC_STRIPE_MODE", "invalid"],
    ["POLAR_ENVIRONMENT", "production"],
    ["POLAR_ENVIRONMENT", "invalid"],
    ["STRIPE_SECRET_KEY", "sk_live_demo_unit"],
    ["STRIPE_SECRET_KEY", "rk_live_demo_unit"],
    ["STRIPE_SECRET_KEY", "invalid"],
    ["STRIPE_SECRET_KEY", ""],
    ["DEMO_BILLING_PROVIDER_SELECTOR", "invalid"],
  ];
  for (const [key, value] of cases) {
    configureDemo();
    process.env[key] = value;
    expect(isDemoBillingProviderSelectorEnabled()).toBe(false);
    for (const provider of [undefined, "stripe", "polar"])
      expect(() => resolveCheckoutProvider(provider)).toThrow();
  }
});
