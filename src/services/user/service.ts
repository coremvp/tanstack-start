import '@tanstack/react-start/server-only';

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireUserAuth } from "@/lib/supabase/session";
import {
  findLifetimePurchaseByUserId,
  projectBillingSubscription,
  readBillingRelationships,
} from "@/services/billing/status";

import { createLogger } from "@/lib/logger";

const logger = createLogger("UserService");

const toIsoString = (value: Date | string | null | undefined) => {
  if (!value) {
    return null;
  }

  return value instanceof Date ? value.toISOString() : value;
};

const hasPersistedLifetimePurchase = (lifetimePurchase: unknown) => {
  if (
    !lifetimePurchase ||
    typeof lifetimePurchase !== "object" ||
    Array.isArray(lifetimePurchase)
  ) {
    return false;
  }

  const { priceId, tierId, purchasedAt } = lifetimePurchase as {
    priceId?: unknown;
    tierId?: unknown;
    purchasedAt?: unknown;
  };

  return Boolean((priceId || tierId) && purchasedAt);
};

const hasPersistedActiveSubscription = (subscription: unknown) => {
  if (
    !subscription ||
    typeof subscription !== "object" ||
    Array.isArray(subscription)
  ) {
    return false;
  }

  const { status, provider, eligible } = subscription as {
    status?: unknown;
    provider?: unknown;
    eligible?: unknown;
  };

  if (provider === "polar") return eligible === true;

  return status === "active" || status === "trialing";
};

export const deriveUserPurchaseFlags = ({
  lifetimePurchase,
  subscription,
}: {
  lifetimePurchase: unknown;
  subscription: unknown;
}) => {
  const hasLifetimePurchase = hasPersistedLifetimePurchase(lifetimePurchase);
  const hasActiveSubscription = hasPersistedActiveSubscription(subscription);

  return {
    hasActiveSubscription,
    hasLifetimePurchase,
    hasPurchase: hasLifetimePurchase || hasActiveSubscription,
  };
};

export async function fetchAuthenticatedUserStatus() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const [lifetimePurchase, relationships] = await Promise.all([
    findLifetimePurchaseByUserId(user.id),
    readBillingRelationships(user.id),
  ]);
  const { customer, subscription, subscriptions, managementTargets } =
    relationships;
  const { hasActiveSubscription, hasLifetimePurchase, hasPurchase } =
    deriveUserPurchaseFlags({
      lifetimePurchase,
      subscription,
    });

  return {
    authenticated: true,
    hasActiveSubscription,
    hasLifetimePurchase,
    hasPurchase,
    data: {
      email: user.email ?? "",
      subscriptions: subscriptions.map(projectBillingSubscription),
      managementTargets,
      lifetimePurchase: lifetimePurchase
        ? {
            provider: lifetimePurchase.provider,
            priceId: lifetimePurchase.priceId,
            tierId: lifetimePurchase.tierId,
            purchasedAt: toIsoString(lifetimePurchase.purchasedAt),
          }
        : null,
      customer: customer
        ? {
            stripeCustomerId: customer.stripeCustomerId,
            priceId: customer.priceId,
            purchasedAt: toIsoString(customer.purchasedAt),
          }
        : null,
      subscription: subscription
        ? projectBillingSubscription(subscription)
        : null,
    },
  };
}

export async function fetchUserSubscription() {
  const supabase = await createSupabaseServerClient();
  const user = await requireUserAuth(supabase);

  logger.debug("Fetching subscription for user", { userId: user.id });
  return (await readBillingRelationships(user.id)).subscription;
}
