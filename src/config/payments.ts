import "@tanstack/react-start/server-only";

import { z } from "zod";

import { getStripeCatalogMode } from "@/config/stripe-catalog";
import { resolveStripeSecretKey } from "@/utils/stripe/credentials";

export const paymentProviderSchema = z.enum(["stripe", "polar"]);
export const polarEnvironmentSchema = z.enum(["sandbox", "production"]);

export const getPaymentProvider = () =>
  paymentProviderSchema.parse(process.env.PAYMENT_PROVIDER?.trim() || "stripe");

export const getPolarEnvironment = () =>
  polarEnvironmentSchema.parse(
    process.env.POLAR_ENVIRONMENT?.trim() || "sandbox",
  );

export const getPolarOrganizationId = () =>
  z.uuid().parse(process.env.POLAR_ORGANIZATION_ID?.trim());

// These are application offers, never product IDs supplied by a browser.
export const getPolarProductId = (tierId: string) => {
  const productId = {
    "tier-individual": process.env.POLAR_INDIVIDUAL_PRODUCT_ID,
    "tier-enterprise": process.env.POLAR_TEAM_PRODUCT_ID,
  }[tierId];

  return z.uuid().parse(productId?.trim());
};

export const getPolarSubscriptionProductId = (
  tierId: string,
  billingPeriod: "monthly" | "yearly",
) => {
  const products = {
    "tier-starter": {
      monthly: process.env.POLAR_STARTER_PRODUCT_ID_MONTHLY,
      yearly: process.env.POLAR_STARTER_PRODUCT_ID_YEARLY,
    },
    "tier-pro": {
      monthly: process.env.POLAR_PRO_PRODUCT_ID_MONTHLY,
      yearly: process.env.POLAR_PRO_PRODUCT_ID_YEARLY,
    },
    "tier-business": {
      monthly: process.env.POLAR_BUSINESS_PRODUCT_ID_MONTHLY,
      yearly: process.env.POLAR_BUSINESS_PRODUCT_ID_YEARLY,
    },
  };
  const offer = products[tierId as keyof typeof products];
  return z.uuid().parse(offer?.[billingPeriod]?.trim());
};

// This opt-in is for a public test demo, never for selecting live payments.
function demoBillingSelectorRequested() {
  const value = process.env.DEMO_BILLING_PROVIDER_SELECTOR?.trim() || "false";
  if (value !== "true" && value !== "false")
    throw new Error("Invalid demo billing configuration.");
  return value === "true";
}

function assertDemoBillingConfiguration() {
  if (getStripeCatalogMode() !== "test" || getPolarEnvironment() !== "sandbox")
    throw new Error("Demo billing requires test payments.");
  resolveStripeSecretKey("test", process.env.STRIPE_SECRET_KEY);
}

export function isDemoBillingProviderSelectorEnabled() {
  try {
    if (!demoBillingSelectorRequested()) return false;
    assertDemoBillingConfiguration();
    return true;
  } catch {
    return false;
  }
}

export function resolveCheckoutProvider(requestedProvider?: unknown) {
  if (demoBillingSelectorRequested()) {
    // Check before any provider, customer or catalog work, even with no override.
    assertDemoBillingConfiguration();
    return requestedProvider === undefined
      ? getPaymentProvider()
      : paymentProviderSchema.parse(requestedProvider);
  }
  if (requestedProvider !== undefined)
    throw new Error("Checkout provider selection is disabled.");
  return getPaymentProvider();
}
