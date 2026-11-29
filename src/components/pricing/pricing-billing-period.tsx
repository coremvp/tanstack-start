"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

import type { SubscriptionBillingPeriod } from "@/config/pricing.config";

const BillingPeriodContext = createContext<{
  billingPeriod: SubscriptionBillingPeriod;
  setBillingPeriod: (period: SubscriptionBillingPeriod) => void;
} | null>(null);

export function PricingBillingPeriodProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [billingPeriod, setBillingPeriod] =
    useState<SubscriptionBillingPeriod>("yearly");

  return (
    <BillingPeriodContext.Provider value={{ billingPeriod, setBillingPeriod }}>
      {children}
    </BillingPeriodContext.Provider>
  );
}

export function usePricingBillingPeriod() {
  const context = useContext(BillingPeriodContext);
  if (!context) {
    throw new Error(
      "Pricing must be rendered inside its billing period provider.",
    );
  }
  return context;
}
