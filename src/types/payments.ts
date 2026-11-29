export type PaymentProvider = "stripe" | "polar";

export type PricingCheckoutOptions = {
  provider: PaymentProvider | null;
  demoSelectorEnabled: boolean;
  availableOffers: readonly string[];
};

export const pricingProviderCookie = "pricing-provider";
