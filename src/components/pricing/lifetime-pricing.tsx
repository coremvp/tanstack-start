"use client";

import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";

import { lifetimeTiers } from "@/config/pricing.config";
import { useCheckoutMutation } from "@/hooks/billing";
import type { PricingCheckoutOptions } from "@/types/payments";
import {
  getUnavailableCheckoutLabel,
  PricingCard,
  PricingPageShell,
} from "./pricing-shared";

const lifetimeFlow = [
  "One-time checkout",
  "Signed webhook",
  "Persisted purchase",
  "Lifetime access",
] as const;

export function LifetimePricing({
  checkout,
}: {
  checkout: PricingCheckoutOptions;
}) {
  const hydrated = useHydrated();
  const checkoutMutation = useCheckoutMutation();
  const [loadingTierId, setLoadingTierId] = useState<string | null>(null);

  const handleCheckout = async (tierId: string) => {
    setLoadingTierId(tierId);
    try {
      const result = await checkoutMutation.mutateAsync({
        tierId,
        ...(checkout.demoSelectorEnabled && checkout.provider
          ? { provider: checkout.provider }
          : {}),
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
      mode="lifetime"
      title="Lifetime pricing"
      description="Compare plans with a one-time payment."
      tiers={lifetimeTiers}
      steps={lifetimeFlow}
    >
      {lifetimeTiers.map((tier) => (
        <PricingCard
          key={tier.id}
          tierId={tier.id}
          name={tier.name}
          description={tier.description}
          price={tier.price}
          interval="one-time"
          billingNote="One payment. No recurring charge."
          features={tier.features}
          featured={tier.featured}
          actionLabel={
            checkout.availableOffers.includes(tier.id)
              ? "Try test checkout"
              : getUnavailableCheckoutLabel(checkout)
          }
          loading={loadingTierId === tier.id}
          disabled={!hydrated || !checkout.availableOffers.includes(tier.id)}
          onAction={() => handleCheckout(tier.id)}
        />
      ))}
    </PricingPageShell>
  );
}
