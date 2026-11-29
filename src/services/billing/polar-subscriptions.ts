import "@tanstack/react-start/server-only";

import type { models } from "@polar-sh/sdk/2026-10";
import { z } from "zod";

import {
  getPolarEnvironment,
  getPolarOrganizationId,
  getPolarSubscriptionProductId,
} from "@/config/payments";
import {
  subscriptionTiers,
  type SubscriptionBillingPeriod,
} from "@/config/pricing.config";
import type {
  PolarCheckout,
  PolarRecurringOffer,
  PolarSubscription,
} from "@/lib/db/models";
import { PolarRepository } from "@/lib/db/repositories/polar.repository";
import { PolarSubscriptionRepository } from "@/lib/db/repositories/polar-subscription.repository";
import { getPolar } from "@/lib/polar/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getErrorRedirect, getURL } from "@/utils/helpers";

import { polarFixedPriceSchema } from "./polar-evidence";
import {
  polarSubscriptionSchema,
  requirePolarEvidence,
  verifyPolarFunding,
  verifyPolarSubscriptionIdentity,
  type VerifiedPolarSubscription,
} from "./polar-subscription-evidence";
import type { CheckoutResponse } from "./checkout";
import type { PolarFundingCandidate } from "./polar-subscription-policy";
import { findOwnedPolarCustomer } from "./polar-customer";
import { isPolarSubscriptionEligible } from "./polar-subscription-policy";

export async function checkoutWithPolarSubscription(
  tierId: string,
  billingPeriod: SubscriptionBillingPeriod,
  e2eRunId?: string,
): Promise<CheckoutResponse> {
  try {
    const tier = subscriptionTiers.find((candidate) => candidate.id === tierId);
    requirePolarEvidence(tier);
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user || user.is_anonymous || !user.email)
      throw new Error("Sign in before starting a subscription.");
    if (!process.env.POLAR_WEBHOOK_SECRET?.trim())
      throw new Error("Polar webhook is not configured.");
    const organizationId = getPolarOrganizationId();
    const productId = getPolarSubscriptionProductId(tierId, billingPeriod);
    const polar = getPolar();
    const product = await polar.products.get(productId);
    requirePolarEvidence(
      product.id === productId &&
        product.organization_id === organizationId &&
        product.is_recurring &&
        !product.is_archived &&
        product.recurring_interval ===
          (billingPeriod === "monthly" ? "month" : "year") &&
        product.recurring_interval_count === 1,
    );
    const activePrices = product.prices.filter((price) => !price.is_archived);
    requirePolarEvidence(activePrices.length === 1);
    const price = polarFixedPriceSchema.parse(activePrices[0]);
    requirePolarEvidence(price.product_id === productId);
    const runId =
      e2eRunId === undefined
        ? undefined
        : z
            .string()
            .min(1)
            .max(128)
            .regex(/^[A-Za-z0-9_.:-]+$/)
            .parse(e2eRunId);
    const knownCustomer = await findOwnedPolarCustomer(user.id, organizationId);
    const checkout = await polar.checkouts.create({
      products: [productId],
      currency: price.price_currency as models.PresentmentCurrency,
      allow_discount_codes: true,
      allow_trial: true,
      ...(knownCustomer
        ? { customer_id: knownCustomer }
        : { external_customer_id: user.id, customer_email: user.email }),
      success_url: getURL("/checkout/success"),
      return_url: getURL("/pricing/subscription"),
      metadata: {
        purchaseEmailContract: "v1",
        ...(runId ? { e2eRunId: runId } : {}),
      },
    });
    requirePolarEvidence(
      checkout.organization_id === organizationId &&
        checkout.product_id === productId &&
        checkout.product_price_id === price.id &&
        checkout.amount === price.price_amount &&
        checkout.currency === price.price_currency,
    );
    const url = new URL(checkout.url);
    requirePolarEvidence(
      url.protocol === "https:" &&
        url.hostname ===
          (getPolarEnvironment() === "sandbox"
            ? "sandbox.polar.sh"
            : "polar.sh"),
    );
    await PolarRepository.createCheckout({
      checkoutId: checkout.id,
      purpose: "subscription",
      billingPeriod,
      environment: getPolarEnvironment(),
      organizationId,
      tierId,
      productId,
      priceId: price.id,
      catalogAmount: price.price_amount,
      currency: price.price_currency,
      guest: false,
      userId: user.id,
      customerId: knownCustomer ?? null,
      email: user.email.trim().toLowerCase(),
      e2eRunId: runId ?? null,
    });
    return { sessionId: checkout.id, checkoutUrl: url.toString() };
  } catch (error) {
    return {
      errorRedirect: getErrorRedirect(
        "/checkout/success",
        "Checkout unavailable.",
        error instanceof Error &&
          error.message === "Sign in before starting a subscription."
          ? error.message
          : "Check the configured subscription offer and payment provider.",
      ),
    };
  }
}

function savedOffer(saved: PolarCheckout): PolarRecurringOffer {
  requirePolarEvidence(saved.billingPeriod);
  return {
    tierId: saved.tierId,
    billingPeriod: saved.billingPeriod,
    productId: saved.productId,
    priceId: saved.priceId,
    catalogAmount: saved.catalogAmount,
    currency: saved.currency,
  };
}

function retainedOffers(
  saved: PolarCheckout,
  existing: PolarSubscription | null,
): PolarRecurringOffer[] {
  return [
    savedOffer(saved),
    ...(existing
      ? [
          {
            tierId: existing.tierId,
            billingPeriod: existing.billingPeriod,
            productId: existing.productId,
            priceId: existing.priceId,
            catalogAmount: existing.catalogAmount,
            currency: existing.currency,
          },
          ...(existing.fundingOffer ? [existing.fundingOffer] : []),
        ]
      : []),
  ];
}

function configuredOffersForProduct(productId: string) {
  return subscriptionTiers.flatMap((tier) =>
    (["monthly", "yearly"] as const).flatMap((billingPeriod) => {
      try {
        return getPolarSubscriptionProductId(tier.id, billingPeriod) ===
          productId
          ? [{ tierId: tier.id, billingPeriod }]
          : [];
      } catch {
        return [];
      }
    }),
  );
}

function resolveCurrentOffer(
  subscription: VerifiedPolarSubscription,
  saved: PolarCheckout,
  existing: PolarSubscription | null,
): PolarRecurringOffer {
  const price = subscription.prices[0];
  requirePolarEvidence(
    price.product_id === subscription.product_id &&
      subscription.currency === price.price_currency &&
      subscription.product.recurring_interval ===
        subscription.recurring_interval,
  );
  const retained = retainedOffers(saved, existing).find(
    (offer) =>
      offer.productId === subscription.product_id &&
      offer.priceId === price.id &&
      offer.catalogAmount === price.price_amount &&
      offer.currency === subscription.currency &&
      (offer.billingPeriod === "monthly" ? "month" : "year") ===
        subscription.recurring_interval,
  );
  if (retained) return retained;
  requirePolarEvidence(!price.is_archived && !subscription.product.is_archived);
  const configured = configuredOffersForProduct(subscription.product_id).find(
    ({ billingPeriod }) =>
      subscription.recurring_interval ===
      (billingPeriod === "monthly" ? "month" : "year"),
  );
  requirePolarEvidence(configured);
  return {
    ...configured,
    productId: subscription.product_id,
    priceId: price.id,
    catalogAmount: price.price_amount,
    currency: price.price_currency,
  };
}

export async function reconcilePolarSubscription(
  subscriptionId: string,
  eventType: string,
  triggeringOrder?: models.Order,
) {
  const polar = getPolar();
  const subscription = polarSubscriptionSchema.parse(
    await polar.subscriptions.get(subscriptionId),
  );
  const environment = getPolarEnvironment();
  const existing = await PolarSubscriptionRepository.findById(
    subscription.id,
    environment,
  );
  const checkoutId = existing?.checkoutId ?? subscription.checkout_id;
  requirePolarEvidence(checkoutId);
  const saved = await PolarRepository.findCheckout(checkoutId);
  requirePolarEvidence(saved);
  verifyPolarSubscriptionIdentity(saved, subscription, existing, environment);
  let purchaseCheckout: models.Checkout | undefined;
  if (!existing || triggeringOrder) {
    const checkout = await polar.checkouts.get(saved.checkoutId);
    purchaseCheckout = checkout;
    requirePolarEvidence(
      checkout.status === "succeeded" &&
        (checkout.subscription_id == null ||
          checkout.subscription_id === subscription.id) &&
        checkout.customer_id === subscription.customer_id &&
        checkout.organization_id === saved.organizationId &&
        checkout.product_id === saved.productId &&
        checkout.product_price_id === saved.priceId &&
        (checkout.external_customer_id === saved.userId ||
          (checkout.external_customer_id == null &&
            saved.customerId === checkout.customer_id)),
    );
  }
  const offer = resolveCurrentOffer(subscription, saved, existing);
  const fundingOffers = [offer, ...retainedOffers(saved, existing)];
  const discoveredOffers = new Map<string, PolarRecurringOffer>();
  const fundingFromOrder = async (order: models.Order) => {
    if (!order.product_id || !order.items.some((item) => item.product_price_id))
      return null;
    let approved = fundingOffers.find(
      (candidate) =>
        candidate.productId === order.product_id &&
        order.items.some((item) => item.product_price_id === candidate.priceId),
    );
    if (!approved) {
      const floor = existing?.fundedFrom?.getTime();
      if (
        floor !== undefined &&
        order.items.length > 0 &&
        order.items.every((item) => {
          const from = new Date(item.start_timestamp ?? "").getTime();
          return Number.isFinite(from) && from < floor;
        })
      )
        // The funding policy already rejects these older service starts. A
        // superseded period need not retain an active catalog product today.
        return null;
      const configured = configuredOffersForProduct(order.product_id);
      if (!configured.length) return null;
      let discovered = discoveredOffers.get(order.product_id);
      if (!discovered) {
        // Resolve only configured products present in this bounded order page
        // or exact triggering order, never scan the provider catalog.
        const product = await polar.products.get(order.product_id);
        requirePolarEvidence(
          product.id === order.product_id &&
            product.organization_id === saved.organizationId &&
            product.is_recurring &&
            !product.is_archived &&
            product.recurring_interval_count === 1,
        );
        const mapping = configured.find(
          ({ billingPeriod }) =>
            product.recurring_interval ===
            (billingPeriod === "monthly" ? "month" : "year"),
        );
        requirePolarEvidence(mapping);
        const prices = product.prices.filter((price) => !price.is_archived);
        requirePolarEvidence(prices.length === 1);
        const price = polarFixedPriceSchema.parse(prices[0]);
        requirePolarEvidence(price.product_id === product.id);
        discovered = {
          ...mapping,
          productId: product.id,
          priceId: price.id,
          catalogAmount: price.price_amount,
          currency: price.price_currency,
        };
        discoveredOffers.set(product.id, discovered);
      }
      if (
        order.items.some((item) => item.product_price_id === discovered.priceId)
      )
        approved = discovered;
    }
    return approved
      ? verifyPolarFunding(order, subscription, approved, saved)
      : null;
  };
  // A null access-funding candidate can also mean an unknown retained price.
  // Only positively verified original trial orders are excluded from email history.
  const verifiedTrialOnlyOrder = (order: models.Order) => {
    const offer = fundingOffers.find(
      (candidate) => candidate.productId === order.product_id,
    );
    if (
      !offer ||
      !subscription.trial_start ||
      !subscription.trial_end ||
      order.billing_reason !== "subscription_create"
    )
      return false;
    const created = new Date(order.created_at).getTime();
    if (
      created < new Date(subscription.trial_start).getTime() ||
      created >= new Date(subscription.trial_end).getTime()
    )
      return false;
    try {
      return verifyPolarFunding(order, subscription, offer, saved) === null;
    } catch {
      return false;
    }
  };
  let unresolvedEmailHistory = false;
  const observeEmailHistory = (
    order: models.Order,
    funding: PolarFundingCandidate | null,
  ) => {
    if (!funding && !verifiedTrialOnlyOrder(order))
      unresolvedEmailHistory = true;
  };
  const candidates: PolarFundingCandidate[] = [];
  const acceptsFunding =
    eventType !== "subscription.created" &&
    eventType !== "order.refunded" &&
    ["active", "trialing"].includes(subscription.status);
  let reconciliationRequired = false;
  let directCurrentFunding: PolarFundingCandidate | undefined;
  let triggeringFunding: PolarFundingCandidate | null | undefined;
  if (acceptsFunding) {
    if (triggeringOrder) {
      const candidate = await fundingFromOrder(triggeringOrder);
      triggeringFunding = candidate;
      observeEmailHistory(triggeringOrder, candidate);
      if (candidate) {
        candidates.push(candidate);
        // An exact paid order for the provider's current service start is
        // usable without pretending a truncated history is complete.
        if (
          candidate.offer.productId === offer.productId &&
          candidate.offer.priceId === offer.priceId &&
          candidate.from.getTime() ===
            new Date(subscription.current_period_start).getTime()
        )
          directCurrentFunding = candidate;
      }
    }
    // A missed paid period from a retained or currently configured offer can
    // bridge into a paid plan change even if that offer was never saved locally.
    // Discover by owned subscription; each order still needs its approved offer.
    const orders = await polar.orders.list({
      subscription_id: subscription.id,
      status: ["paid", "partially_refunded", "refunded"],
      sorting: ["-created_at"],
      limit: 10,
    });
    if (orders.pagination.total_count > 10) reconciliationRequired = true;
    for (const order of orders.items) {
      const candidate = await fundingFromOrder(order);
      observeEmailHistory(order, candidate);
      if (candidate) candidates.push(candidate);
    }
    if (existing?.fundingOrderId && existing.fundingOffer) {
      const order = await polar.orders.get(existing.fundingOrderId);
      const candidate = verifyPolarFunding(
        order,
        subscription,
        existing.fundingOffer,
        saved,
      );
      if (candidate) candidates.push(candidate);
    }
  }
  const toDate = (value: string | null) => (value ? new Date(value) : null);
  // A truncated page cannot establish globally latest funding. A directly
  // verified current paid order can anchor the bounded suffix needed to bridge
  // from persisted funding; the repository still rejects gaps and ambiguity.
  const funding = reconciliationRequired
    ? directCurrentFunding
      ? candidates.filter(
          (candidate) =>
            candidate.from.getTime() >=
              (existing?.fundedFrom ?? directCurrentFunding.from).getTime() &&
            candidate.from.getTime() <= directCurrentFunding.from.getTime(),
        )
      : undefined
    : candidates;
  const row = await PolarSubscriptionRepository.reconcile(
    {
      id: subscription.id,
      environment,
      organizationId: saved.organizationId,
      checkoutId: saved.checkoutId,
      userId: saved.userId!,
      customerId: subscription.customer_id,
      ...offer,
      status: subscription.status,
      providerModifiedAt: new Date(
        subscription.modified_at ?? subscription.created_at,
      ),
      currentPeriodStart: new Date(subscription.current_period_start),
      currentPeriodEnd: new Date(subscription.current_period_end),
      trialStart: toDate(subscription.trial_start),
      trialEnd: toDate(subscription.trial_end),
      trialVerified: acceptsFunding && subscription.status === "trialing",
      cancelAtPeriodEnd: subscription.cancel_at_period_end,
      endsAt: toDate(subscription.ends_at),
      endedAt: toDate(subscription.ended_at),
    },
    funding,
    new Date(),
    reconciliationRequired,
  );
  let purchaseConfirmation:
    | { checkoutSessionId: string; email: string; e2eRunId?: string }
    | undefined;
  if (
    eventType === "order.paid" &&
    triggeringOrder &&
    purchaseCheckout?.metadata?.purchaseEmailContract === "v1" &&
    ["subscription_create", "subscription_cycle"].includes(
      triggeringOrder.billing_reason,
    )
  ) {
    const initiality =
      triggeringFunding === null && verifiedTrialOnlyOrder(triggeringOrder)
        ? "trial"
        : classifyPolarInitialFunding(
            candidates,
            triggeringOrder.id,
            reconciliationRequired,
            unresolvedEmailHistory,
          );
    if (initiality === "unknown")
      throw new Error("Purchase email initial Polar funding is unresolved.");
    if (initiality === "initial") {
      if (
        !row ||
        row.reconciliationRequired ||
        !isPolarSubscriptionEligible(row) ||
        !saved.email
      )
        throw new Error(
          "Purchase email requires confirmed Polar subscription access.",
        );
      purchaseConfirmation = {
        checkoutSessionId: `polar:${saved.checkoutId}`,
        email: saved.email,
        e2eRunId: saved.e2eRunId ?? undefined,
      };
    }
  }
  return { ...row, purchaseConfirmation };
}

export function classifyPolarInitialFunding(
  candidates: PolarFundingCandidate[],
  orderId: string,
  truncated: boolean,
  unresolvedHistory = false,
): "initial" | "renewal" | "unknown" {
  const candidate = candidates.find((item) => item.orderId === orderId);
  if (!candidate) return "unknown";
  if (
    candidates.some(
      (item) => item.orderId !== orderId && item.from < candidate.from,
    )
  )
    return "renewal";
  if (
    truncated ||
    unresolvedHistory ||
    candidates.some(
      (item) =>
        item.orderId !== orderId &&
        item.from.getTime() === candidate.from.getTime(),
    )
  )
    return "unknown";
  return "initial";
}
