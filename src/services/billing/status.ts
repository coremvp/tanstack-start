import "@tanstack/react-start/server-only";

import { BillingRepository } from "@/lib/db/repositories/billing.repository";
import { getPolarEnvironment } from "@/config/payments";
import { PolarSubscriptionRepository } from "@/lib/db/repositories/polar-subscription.repository";
import { PolarRepository } from "@/lib/db/repositories/polar.repository";
import { findStripeOffer } from "@/config/stripe-catalog";
import { subscriptionTiers } from "@/config/pricing.config";
import { isPolarSubscriptionEligible } from "./polar-subscription-policy";

export type BillingManagementTarget = {
  id: string;
  provider: "stripe" | "polar";
  label: string;
};
export type BillingSubscription = {
  id: string;
  provider: "stripe" | "polar";
  status: string;
  eligible: boolean;
  priceId: string | null;
  tierId: string | null;
  billingPeriod: "monthly" | "yearly" | null;
  cancelAtPeriodEnd: boolean;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  fundedFrom: Date | null;
  fundedThrough: Date | null;
  trialEnd: Date | null;
  reconciliationRequired: boolean;
  price: {
    product: {
      id: string;
      name: string | null;
      description: string | null;
    } | null;
  } | null;
  managementTarget: string;
};

export async function findLifetimePurchaseByUserId(userId: string) {
  const stripePurchase =
    await BillingRepository.findLifetimePurchaseByUserId(userId);
  if (stripePurchase) return stripePurchase;
  const polarPurchase = await PolarRepository.findPurchase(userId);
  return polarPurchase
    ? {
        provider: "polar" as const,
        priceId: null,
        tierId: polarPurchase.tierId,
        purchasedAt: polarPurchase.purchasedAt,
      }
    : null;
}

export async function readBillingRelationships(
  userId: string,
  now = new Date(),
) {
  const environment = getPolarEnvironment();
  const [stripeRows, polarRows, customer, polarPurchases] = await Promise.all([
    BillingRepository.listSubscriptionsByUserId(userId),
    PolarSubscriptionRepository.listByUserId(userId, environment),
    BillingRepository.findCustomerByUserId(userId),
    PolarRepository.listPurchases(userId, environment),
  ]);
  const subscriptions: BillingSubscription[] = [
    ...stripeRows.map((row): BillingSubscription => {
      const configured = findStripeOffer(row.priceId);
      const offer = configured?.mode === "subscription" ? configured : null;
      return {
        id: row.id,
        provider: "stripe",
        status: row.status ?? "incomplete",
        eligible: row.status === "active" || row.status === "trialing",
        priceId: row.priceId,
        tierId: offer?.tierId ?? null,
        billingPeriod: offer?.billingPeriod ?? null,
        cancelAtPeriodEnd: row.cancelAtPeriodEnd ?? false,
        currentPeriodStart: row.currentPeriodStart,
        currentPeriodEnd: row.currentPeriodEnd,
        fundedFrom: null,
        fundedThrough: null,
        trialEnd: row.trialEnd,
        reconciliationRequired: false,
        price: row.price ? { product: row.price.product } : null,
        managementTarget: `stripe:subscription:${row.id}`,
      };
    }),
    ...polarRows.map((row): BillingSubscription => {
      const tier = subscriptionTiers.find((tier) => tier.id === row.tierId);
      return {
        id: row.id,
        provider: "polar",
        status: row.status,
        eligible: isPolarSubscriptionEligible(row, now),
        priceId: row.priceId,
        tierId: row.tierId,
        billingPeriod: row.billingPeriod,
        cancelAtPeriodEnd: row.cancelAtPeriodEnd,
        currentPeriodStart: row.currentPeriodStart,
        currentPeriodEnd: row.currentPeriodEnd,
        fundedFrom: row.fundedFrom,
        fundedThrough: row.fundedThrough,
        trialEnd: row.trialEnd,
        reconciliationRequired: row.reconciliationRequired,
        price: {
          product: {
            id: row.productId,
            name: tier?.name ?? "Polar subscription",
            description: tier?.description ?? null,
          },
        },
        managementTarget: `polar:subscription:${row.id}`,
      };
    }),
  ];
  const managementTargets: BillingManagementTarget[] = stripeRows.map(
    (row) => ({
      id: `stripe:subscription:${row.id}`,
      provider: "stripe",
      label: row.price?.product?.name ?? "Stripe subscription",
    }),
  );
  if (customer?.stripeCustomerId)
    managementTargets.push({
      id: "stripe:customer",
      provider: "stripe",
      label: "Stripe customer",
    });
  const seenPolarCustomers = new Set<string>();
  for (const row of polarRows) {
    const key = `${row.environment}:${row.organizationId}:${row.customerId}`;
    if (seenPolarCustomers.has(key)) continue;
    seenPolarCustomers.add(key);
    managementTargets.push({
      id: `polar:subscription:${row.id}`,
      provider: "polar",
      label: "Polar customer",
    });
  }
  for (const row of polarPurchases) {
    const key = `${row.environment}:${row.organizationId}:${row.customerId}`;
    if (!row.customerId || seenPolarCustomers.has(key)) continue;
    seenPolarCustomers.add(key);
    managementTargets.push({
      id: `polar:lifetime:${row.checkoutId}`,
      provider: "polar",
      label: "Polar customer",
    });
  }
  return {
    subscriptions,
    managementTargets,
    customer,
    subscription: subscriptions.find((row) => row.eligible) ?? null,
  };
}

export function projectBillingSubscription(row: BillingSubscription) {
  return {
    id: row.id,
    provider: row.provider,
    status: row.status,
    eligible: row.eligible,
    priceId: row.priceId,
    tierId: row.tierId,
    billingPeriod: row.billingPeriod,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    currentPeriodStart: row.currentPeriodStart.toISOString(),
    currentPeriodEnd: row.currentPeriodEnd.toISOString(),
    fundedFrom: row.fundedFrom?.toISOString() ?? null,
    fundedThrough: row.fundedThrough?.toISOString() ?? null,
    trialEnd: row.trialEnd?.toISOString() ?? null,
    reconciliationRequired: row.reconciliationRequired,
    product: row.price?.product ?? null,
    managementTarget: row.managementTarget,
  };
}
