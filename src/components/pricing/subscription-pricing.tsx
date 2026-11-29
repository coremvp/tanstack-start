"use client";

import { useHydrated, useRouter } from '@tanstack/react-router';
import { useState } from "react";

import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getSubscriptionPriceDisplay,
  getSubscriptionSavingsLabel,
  subscriptionBillingPeriods,
  subscriptionTiers,
} from "@/config/pricing.config";
import { useGetUserSession } from "@/hooks/auth";
import { useCheckoutMutation } from "@/hooks/billing";
import type { PricingCheckoutOptions } from "@/types/payments";

import {
  getUnavailableCheckoutLabel,
  PricingCard,
  PricingPageShell,
} from "./pricing-shared";
import { usePricingBillingPeriod } from "./pricing-billing-period";

const savingsLabel = getSubscriptionSavingsLabel(subscriptionTiers);

const subscriptionFlow = [
  "Subscription checkout",
  "Signed lifecycle events",
  "Persisted subscription state",
  "Access + customer portal",
] as const;

export function SubscriptionPricing({
  checkout,
}: {
  checkout: PricingCheckoutOptions;
}) {
  const router = useRouter();
  const hydrated = useHydrated();
  const checkoutMutation = useCheckoutMutation();
  const { data: session, isLoading: isSessionLoading } = useGetUserSession();
  const [loadingTierId, setLoadingTierId] = useState<string | null>(null);
  const { billingPeriod, setBillingPeriod } = usePricingBillingPeriod();

  const handleCheckout = async (tierId: string) => {
    if (!session) {
      router.navigate({ href: "/signin?error=Sign%20in%20before%20starting%20a%20subscription." });
      return;
    }

    setLoadingTierId(tierId);
    try {
      const result = await checkoutMutation.mutateAsync({
        tierId,
        ...(checkout.demoSelectorEnabled && checkout.provider
          ? { provider: checkout.provider }
          : {}),
        billingPeriod,
      });

      if (result.checkoutUrl) {
        window.location.href = result.checkoutUrl;
      } else if (result.errorRedirect) {
        window.location.href = result.errorRedirect;
      }
    } finally {
      setLoadingTierId(null);
    }
  };

  return (
    <PricingPageShell
      checkout={checkout}
      mode="subscription"
      title="Subscription pricing"
      description="Compare monthly and yearly subscription plans."
      tiers={subscriptionTiers}
      steps={subscriptionFlow}
      controls={
        <Tabs
          className="max-w-full"
          value={billingPeriod}
          onValueChange={(value) => {
            if (value === "monthly" || value === "yearly")
              setBillingPeriod(value);
          }}
        >
          <TabsList
            aria-label="Billing period"
            className="inline-grid h-11 w-64 max-w-full grid-cols-[0.7fr_1.3fr] rounded-full border border-gray-200 bg-gray-50 p-1"
          >
            {Object.entries(subscriptionBillingPeriods).map(([id, period]) => (
              <TabsTrigger
                key={id}
                value={id}
                disabled={!hydrated}
                className="h-9 min-w-0 rounded-full px-2 font-normal text-gray-500 data-[state=active]:bg-white data-[state=active]:text-gray-950 sm:px-4"
              >
                {period.label}
                {id === "yearly" && savingsLabel && (
                  <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-medium text-orange-800">
                    {savingsLabel}
                  </span>
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      }
    >
      {subscriptionTiers.map((tier) => {
        const available = checkout.availableOffers.includes(
          `${tier.id}:${billingPeriod}`,
        );
        const displayPrice = getSubscriptionPriceDisplay(tier, billingPeriod);

        return (
          <PricingCard
            key={tier.id}
            tierId={tier.id}
            name={tier.name}
            description={tier.description}
            price={displayPrice.amount}
            interval={displayPrice.interval}
            billingNote={displayPrice.billingNote}
            features={tier.features}
            featured={tier.featured}
            actionLabel={
              available
                ? "Try test checkout"
                : getUnavailableCheckoutLabel(checkout)
            }
            loading={loadingTierId === tier.id}
            disabled={!hydrated || isSessionLoading || !available}
            onAction={() => handleCheckout(tier.id)}
          />
        );
      })}
    </PricingPageShell>
  );
}
