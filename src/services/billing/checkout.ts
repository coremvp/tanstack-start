import "@tanstack/react-start/server-only";

import {
  resolveCheckoutProvider,
  isDemoBillingProviderSelectorEnabled,
  paymentProviderSchema,
  getPolarOrganizationId,
  getPolarProductId,
  getPolarSubscriptionProductId,
} from "@/config/payments";
import {
  lifetimeTiers,
  subscriptionTiers,
  type SubscriptionBillingPeriod,
} from "@/config/pricing.config";
import {
  getApprovedCheckoutMode,
  getStripeLifetimeOffer,
  getStripeSubscriptionOffer,
} from "@/config/stripe-catalog";
import { getErrorRedirect } from "@/utils/helpers";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { checkoutWithStripe } from "./service";
import { checkoutWithPolarLifetime } from "./polar";
import { checkoutWithPolarSubscription } from "./polar-subscriptions";

export type CheckoutResponse = {
  errorRedirect?: string;
  sessionId?: string;
  checkoutUrl?: string | null;
};

export function getLifetimeCheckoutAvailability(requestedProvider?: unknown) {
  let provider;
  try {
    provider = resolveCheckoutProvider(requestedProvider);
  } catch {
    return [];
  }
  return lifetimeTiers
    .filter((tier) => {
      try {
        if (provider === "stripe")
          return Boolean(getStripeLifetimeOffer(tier.id).priceId);
        getPolarProductId(tier.id);
        getPolarOrganizationId();
        return Boolean(
          process.env.POLAR_ACCESS_TOKEN?.trim() &&
            process.env.POLAR_WEBHOOK_SECRET?.trim(),
        );
      } catch {
        return false;
      }
    })
    .map((tier) => tier.id);
}

export function getSubscriptionCheckoutAvailability(
  requestedProvider?: unknown,
) {
  let provider;
  try {
    provider = resolveCheckoutProvider(requestedProvider);
  } catch {
    return [];
  }
  return subscriptionTiers.flatMap((tier) =>
    (["monthly", "yearly"] as const).flatMap((period) => {
      try {
        if (provider === "stripe")
          return getStripeSubscriptionOffer(tier.id, period).priceId
            ? [`${tier.id}:${period}`]
            : [];
        getPolarSubscriptionProductId(tier.id, period);
        getPolarOrganizationId();
        return process.env.POLAR_ACCESS_TOKEN?.trim() &&
          process.env.POLAR_WEBHOOK_SECRET?.trim()
          ? [`${tier.id}:${period}`]
          : [];
      } catch {
        return [];
      }
    }),
  );
}

const unavailable = (): CheckoutResponse => ({
  errorRedirect: getErrorRedirect(
    "/checkout/success",
    "Checkout unavailable.",
    "Select a configured offer for the payment provider.",
  ),
});

export async function checkoutLifetime(
  tierId: string,
  e2eRunId?: string,
  requestedProvider?: unknown,
): Promise<CheckoutResponse> {
  try {
    const provider = resolveCheckoutProvider(requestedProvider);
    if (!lifetimeTiers.some((tier) => tier.id === tierId)) return unavailable();
    if (provider === "stripe")
      return checkoutWithStripe(
        getStripeLifetimeOffer(tierId).priceId,
        "/checkout/success",
        { e2eRunId },
      );
    return checkoutWithPolarLifetime(tierId, e2eRunId);
  } catch {
    return unavailable();
  }
}

export async function checkoutSubscription(
  tierId: string,
  period: SubscriptionBillingPeriod,
  e2eRunId?: string,
  requestedProvider?: unknown,
): Promise<CheckoutResponse> {
  try {
    const provider = resolveCheckoutProvider(requestedProvider);
    if (!subscriptionTiers.some((tier) => tier.id === tierId))
      return unavailable();
    if (provider === "stripe") {
      const supabase = await createSupabaseServerClient();
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();
      if (error || !user || user.is_anonymous || !user.email)
        return {
          errorRedirect: getErrorRedirect(
            "/checkout/success",
            "Checkout unavailable.",
            "Sign in before starting a subscription.",
          ),
        };
      return checkoutWithStripe(
        getStripeSubscriptionOffer(tierId, period).priceId,
        "/checkout/success",
        { e2eRunId },
      );
    }
    return checkoutWithPolarSubscription(tierId, period, e2eRunId);
  } catch {
    return unavailable();
  }
}

// The legacy price parameter cannot override the selected offer.
export function isStripeCheckoutAllowed(priceId: string) {
  try {
    return (
      resolveCheckoutProvider() === "stripe" &&
      getApprovedCheckoutMode(priceId) !== null
    );
  } catch {
    return false;
  }
}

// The query/cookie is a display preference. Checkout validates its own request.
export function getPricingCheckoutOptions(
  mode: "lifetime" | "subscription",
  preferredProvider?: unknown,
) {
  const demoSelectorEnabled = isDemoBillingProviderSelectorEnabled();
  const preference = paymentProviderSchema.safeParse(preferredProvider);
  const requestedProvider =
    demoSelectorEnabled && preference.success ? preference.data : undefined;
  try {
    const provider = resolveCheckoutProvider(requestedProvider);
    return {
      provider,
      demoSelectorEnabled,
      availableOffers:
        mode === "lifetime"
          ? getLifetimeCheckoutAvailability(requestedProvider)
          : getSubscriptionCheckoutAvailability(requestedProvider),
    };
  } catch {
    return { provider: null, demoSelectorEnabled: false, availableOffers: [] };
  }
}
