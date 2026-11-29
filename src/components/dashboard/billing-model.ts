import { findStripeOffer } from "@/config/stripe-catalog";
import {
  lifetimeTiers,
  type PricingFeature,
  subscriptionTiers,
} from "@/config/pricing.config";
import type {
  UserBillingSubscription,
  UserStatusResponse,
} from "@/hooks/billing/use-user-status";

/**
 * Turns the saved billing state from `/api/user/status` into what the billing
 * page shows. It holds no copy: the page translates each `kind`.
 */

export type BillingProvider = "stripe" | "polar";
export type BillingTone = "ok" | "info" | "warn" | "bad" | "neutral";
export type BillingCycle = "monthly" | "yearly" | "lifetime";

export type BillingAlert = {
  kind:
    | "pastDue"
    | "pastDueLocked"
    | "incomplete"
    | "expired"
    | "paused"
    | "canceled"
    | "cancelling"
    | "cancellingUndated"
    | "cancellingLocked"
    | "noAccess"
    | "trial";
  tone: "info" | "warn" | "bad";
  date: string | null;
};

export type BillingFact =
  | {
      kind:
        | "renews"
        | "trialEnds"
        | "accessUntil"
        | "paidThrough"
        | "periodEnds"
        | "purchased";
      date: string;
    }
  | { kind: "pending" }
  | { kind: "cycle"; cycle: BillingCycle }
  | { kind: "provider"; provider: BillingProvider };

export type BillingPlan = {
  kind: "subscription" | "lifetime";
  tierId: string | null;
  productName: string | null;
  price: { amount: string; cycle: BillingCycle } | null;
  /** Provider subscription status, or `lifetime`. */
  status: string;
  tone: BillingTone;
  hasAccess: boolean;
  provider: BillingProvider;
};

export type BillingView = {
  plan: BillingPlan | null;
  alert: BillingAlert | null;
  /** The one next step for this state, shown in the plan panel. */
  stateAction: "fixPayment" | "addCard" | "resume" | "viewPlans" | null;
  /** Plan changes happen in the provider portal. */
  canChangePlan: boolean;
  facts: BillingFact[];
  /** Dated copy only when the date is the real charge deadline. */
  cancel:
    | { kind: "renewal" | "trial"; date: string }
    | { kind: "stopRenewal" | "pastDue"; date: null }
    | null;
  /**
   * Every valued catalog feature, such as credits and support, with this
   * plan's value; a feature the plan lacks has no value.
   */
  features: PricingFeature[];
  portalTarget: string | null;
  /** The provider whose portal `portalTarget` opens. */
  portalProvider: BillingProvider;
  /** Listed only when the account has more than one subscription. */
  subscriptions: UserBillingSubscription[];
  /** Listed only when the account has more than one billing account. */
  accounts: { id: string; provider: BillingProvider }[];
};

const statusTones: Record<string, BillingTone> = {
  active: "ok",
  trialing: "info",
  past_due: "bad",
  unpaid: "bad",
  incomplete: "warn",
  incomplete_expired: "bad",
  paused: "warn",
  canceled: "neutral",
};

const catalogFeatures = [...subscriptionTiers, ...lifetimeTiers]
  .flatMap((tier): readonly PricingFeature[] => tier.features)
  .filter(
    (feature, index, all) =>
      feature.value &&
      all.findIndex((other) => other.id === feature.id) === index,
  );

const planFeatures = (features: readonly PricingFeature[] = []) =>
  catalogFeatures.map((feature) => ({
    ...feature,
    value: features.find((own) => own.id === feature.id)?.value,
  }));

const cancellableStatuses = new Set([
  "active",
  "trialing",
  "past_due",
  "unpaid",
]);

function subscriptionAlert(
  subscription: UserBillingSubscription,
  accessUntil: string | null,
): BillingAlert | null {
  switch (subscription.status) {
    case "past_due":
    case "unpaid":
      return {
        kind: subscription.eligible ? "pastDue" : "pastDueLocked",
        tone: "bad",
        date: null,
      };
    case "incomplete":
      return { kind: "incomplete", tone: "warn", date: null };
    case "incomplete_expired":
      return { kind: "expired", tone: "bad", date: null };
    case "paused":
      return { kind: "paused", tone: "warn", date: null };
    case "canceled":
      return { kind: "canceled", tone: "info", date: null };
  }
  if (subscription.cancelAtPeriodEnd)
    return !subscription.eligible
      ? { kind: "cancellingLocked", tone: "warn", date: null }
      : accessUntil
        ? { kind: "cancelling", tone: "warn", date: accessUntil }
        : { kind: "cancellingUndated", tone: "warn", date: null };
  // The provider can still report active while no paid period covers today.
  if (!subscription.eligible)
    return { kind: "noAccess", tone: "bad", date: null };
  if (subscription.status === "trialing")
    return {
      kind: "trial",
      tone: "info",
      date: subscription.trialEnd ?? subscription.currentPeriodEnd,
    };
  return null;
}

function subscriptionDateFact(
  subscription: UserBillingSubscription,
  accessUntil: string | null,
): BillingFact {
  const { status, provider, eligible, cancelAtPeriodEnd } = subscription;
  // The status projection has no termination timestamp, so a canceled or
  // expired subscription shows its billing period end, not an "ended" date.
  if (status === "canceled" || status === "incomplete_expired")
    return { kind: "periodEnds", date: subscription.currentPeriodEnd };
  if (status === "trialing" && !cancelAtPeriodEnd)
    return {
      kind: "trialEnds",
      date: subscription.trialEnd ?? subscription.currentPeriodEnd,
    };
  if (cancelAtPeriodEnd && eligible)
    return accessUntil
      ? { kind: "accessUntil", date: accessUntil }
      : { kind: "pending" };
  if (provider === "polar")
    return accessUntil
      ? { kind: "paidThrough", date: accessUntil }
      : { kind: "pending" };
  if (status === "active" && !cancelAtPeriodEnd)
    return { kind: "renews", date: subscription.currentPeriodEnd };
  return { kind: "periodEnds", date: subscription.currentPeriodEnd };
}

function subscriptionView(
  subscription: UserBillingSubscription,
): Omit<
  BillingView,
  "portalTarget" | "portalProvider" | "subscriptions" | "accounts"
> {
  const tier = subscriptionTiers.find(
    (candidate) => candidate.id === subscription.tierId,
  );
  const cycle = subscription.billingPeriod;
  // Polar access follows the paid-through date; Stripe follows the period end.
  const accessUntil =
    subscription.provider === "polar"
      ? (subscription.fundedThrough ?? subscription.trialEnd)
      : subscription.currentPeriodEnd;
  const status = subscription.status;
  const tone =
    subscription.cancelAtPeriodEnd && status === "active"
      ? "warn"
      : (statusTones[status] ?? "neutral");
  const cancel = (): BillingView["cancel"] => {
    if (!cancellableStatuses.has(status) || subscription.cancelAtPeriodEnd)
      return null;
    if (!subscription.eligible) return { kind: "pastDue", date: null };
    if (status === "trialing" && subscription.trialEnd)
      return { kind: "trial", date: subscription.trialEnd };
    // Stripe access runs to the period end. Polar access follows the paid
    // period, which can differ from the period end, so its copy is undated.
    if (status === "active" && subscription.provider === "stripe")
      return { kind: "renewal", date: subscription.currentPeriodEnd };
    return { kind: "stopRenewal", date: null };
  };

  return {
    plan: {
      kind: "subscription",
      tierId: tier?.id ?? null,
      productName: subscription.product?.name ?? null,
      price:
        tier && cycle
          ? {
              amount: cycle === "yearly" ? tier.priceYearly : tier.priceMonthly,
              cycle,
            }
          : null,
      status,
      tone,
      hasAccess: subscription.eligible,
      provider: subscription.provider,
    },
    alert: subscriptionAlert(subscription, accessUntil),
    stateAction: ["past_due", "unpaid", "incomplete"].includes(status)
      ? "fixPayment"
      : !subscription.eligible &&
          !subscription.cancelAtPeriodEnd &&
          (status === "active" || status === "trialing")
        ? "fixPayment"
        : ["canceled", "incomplete_expired"].includes(status)
          ? "viewPlans"
          : subscription.cancelAtPeriodEnd
            ? "resume"
            : status === "trialing"
              ? "addCard"
              : null,
    canChangePlan:
      subscription.eligible &&
      !subscription.cancelAtPeriodEnd &&
      (status === "active" || status === "trialing"),
    facts: [
      subscriptionDateFact(subscription, accessUntil),
      ...(cycle ? [{ kind: "cycle" as const, cycle }] : []),
      { kind: "provider", provider: subscription.provider },
    ],
    cancel: cancel(),
    features: planFeatures(tier?.features),
  };
}

export function createBillingView(status: UserStatusResponse): BillingView {
  const view = createBaseView(status);
  const target = view.portalTarget;
  // Name the portal the button actually opens: an account can hold a Stripe
  // customer and a Polar purchase at the same time.
  const portalProvider: BillingProvider = target?.startsWith("polar:")
    ? "polar"
    : target?.startsWith("stripe:")
      ? "stripe"
      : (view.plan?.provider ?? "stripe");
  return { ...view, portalProvider };
}

function createBaseView(
  status: UserStatusResponse,
): Omit<BillingView, "portalProvider"> {
  const data = status.data;
  const targets = data?.managementTargets ?? [];
  const subscription =
    data?.subscription ??
    (!status.hasLifetimePurchase ? data?.subscriptions[0] : null);
  const shownProvider: BillingProvider | null = subscription
    ? subscription.provider
    : status.hasLifetimePurchase
      ? (data?.lifetimePurchase?.provider ?? "stripe")
      : null;
  // Send actions to the account of the plan on screen, not to another
  // provider's account the user also has.
  const portalTarget =
    subscription?.managementTarget ??
    targets.find((target) => target.provider === shownProvider)?.id ??
    targets[0]?.id ??
    null;
  const shared = {
    portalTarget,
    subscriptions:
      data && data.subscriptions.length > 1 ? data.subscriptions : [],
    accounts:
      targets.length > 1
        ? targets.map(({ id, provider }) => ({ id, provider }))
        : [],
  };

  if (subscription) return { ...subscriptionView(subscription), ...shared };

  if (status.hasLifetimePurchase) {
    const purchase = data?.lifetimePurchase;
    const provider: BillingProvider = purchase?.provider ?? "stripe";
    const tierId =
      provider === "polar"
        ? purchase?.tierId
        : findStripeOffer(data?.customer?.priceId)?.tierId;
    const tier = lifetimeTiers.find((candidate) => candidate.id === tierId);
    const purchasedAt = purchase?.purchasedAt ?? data?.customer?.purchasedAt;
    return {
      ...shared,
      plan: {
        kind: "lifetime",
        tierId: tier?.id ?? null,
        productName: null,
        price: tier ? { amount: tier.price, cycle: "lifetime" } : null,
        status: "lifetime",
        tone: "neutral",
        hasAccess: true,
        provider,
      },
      alert: null,
      stateAction: null,
      canChangePlan: false,
      facts: [
        ...(purchasedAt
          ? [{ kind: "purchased" as const, date: purchasedAt }]
          : []),
        { kind: "cycle", cycle: "lifetime" },
        { kind: "provider", provider },
      ],
      cancel: null,
      features: planFeatures(tier?.features),
    };
  }

  return {
    ...shared,
    plan: null,
    alert: null,
    stateAction: "viewPlans",
    canChangePlan: false,
    facts: [],
    cancel: null,
    features: planFeatures(),
  };
}
