export type StripeCatalogMode = "test" | "live";

export function resolveStripeCatalogMode(value?: string): StripeCatalogMode {
  const mode = value?.trim() || "test";
  if (mode !== "test" && mode !== "live") {
    throw new Error("NEXT_PUBLIC_STRIPE_MODE must be test or live");
  }
  return mode;
}

// Explicit public references are replaced by Vite at build time, including
// on the server. Node tooling uses the same explicit public input. NODE_ENV cannot distinguish a test preview from live billing.
export const getStripeCatalogMode = () =>
  resolveStripeCatalogMode((typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_MODE : import.meta.env.NEXT_PUBLIC_STRIPE_MODE));

export function resolveStripeCatalogId(
  value: string | undefined,
  variable: string,
  kind: "price" | "product",
  mode: StripeCatalogMode = getStripeCatalogMode(),
): string {
  const id = value?.trim() || "";
  // Offers are optional in either mode. Validate only a supplied mapping.
  void mode;
  // First-run test mode can start before billing is configured. Empty IDs do
  // not authorize checkout and never select a different account's catalog.
  if (!id) return "";
  const prefix = kind === "product" ? "prod_" : "price_";
  if (!new RegExp(`^${prefix}[A-Za-z0-9_]+$`).test(id)) {
    throw new Error(`${variable} must be a Stripe ${prefix} ID`);
  }
  return id;
}

// Explicit public references are replaced in browser bundles by Vite. Keep
// these reads lazy: shared pricing and retained access need no checkout catalog.
const lifetimeOffers = () => ({
  "tier-individual": {
    priceId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID : import.meta.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID),
    productId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRODUCT_ID : import.meta.env.NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRODUCT_ID),
  },
  "tier-enterprise": {
    priceId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_TEAM_PRICE_ID : import.meta.env.NEXT_PUBLIC_STRIPE_TEAM_PRICE_ID),
    productId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_TEAM_PRODUCT_ID : import.meta.env.NEXT_PUBLIC_STRIPE_TEAM_PRODUCT_ID),
  },
});
const subscriptionOffers = () => ({
  "tier-starter": {
    monthly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_MONTHLY : import.meta.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_MONTHLY),
    yearly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_YEARLY : import.meta.env.NEXT_PUBLIC_STRIPE_STARTER_PRICE_ID_YEARLY),
    productId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_STARTER_PRODUCT_ID : import.meta.env.NEXT_PUBLIC_STRIPE_STARTER_PRODUCT_ID),
  },
  "tier-pro": {
    monthly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_MONTHLY : import.meta.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_MONTHLY),
    yearly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_YEARLY : import.meta.env.NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_YEARLY),
    productId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_PRO_PRODUCT_ID : import.meta.env.NEXT_PUBLIC_STRIPE_PRO_PRODUCT_ID),
  },
  "tier-business": {
    monthly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_MONTHLY : import.meta.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_MONTHLY),
    yearly: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_YEARLY : import.meta.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRICE_ID_YEARLY),
    productId: (typeof import.meta.env === "undefined" ? process.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRODUCT_ID : import.meta.env.NEXT_PUBLIC_STRIPE_BUSINESS_PRODUCT_ID),
  },
});

export function getStripeLifetimeOffer(tierId: string) {
  const offers = lifetimeOffers();
  const offer = offers[tierId as keyof typeof offers];
  if (!offer) throw new Error("Unknown lifetime offer");
  return {
    priceId: resolveStripeCatalogId(offer.priceId, `${tierId} price`, "price"),
    productId: resolveStripeCatalogId(
      offer.productId,
      `${tierId} product`,
      "product",
    ),
  };
}

export function getStripeSubscriptionOffer(
  tierId: string,
  period: "monthly" | "yearly",
) {
  const offers = subscriptionOffers();
  const offer = offers[tierId as keyof typeof offers];
  if (!offer) throw new Error("Unknown subscription offer");
  return {
    priceId: resolveStripeCatalogId(
      offer[period],
      `${tierId} ${period} price`,
      "price",
    ),
    productId: resolveStripeCatalogId(
      offer.productId,
      `${tierId} product`,
      "product",
    ),
  };
}

// Used only for display; it never grants access or allows checkout.
// Does not check environment variables, credentials or the live catalog.
export function findStripeOffer(priceId: string | null | undefined) {
  if (!priceId) return null;
  for (const [tierId, offer] of Object.entries(lifetimeOffers()))
    if (offer.priceId?.trim() === priceId)
      return { tierId, mode: "payment" as const, billingPeriod: null };
  for (const [tierId, offer] of Object.entries(subscriptionOffers()))
    for (const billingPeriod of ["monthly", "yearly"] as const)
      if (offer[billingPeriod]?.trim() === priceId)
        return { tierId, mode: "subscription" as const, billingPeriod };
  return null;
}

export type ApprovedCheckoutMode = "payment" | "subscription";
export function getApprovedCheckoutMode(
  priceId: string,
): ApprovedCheckoutMode | null {
  const offer = findStripeOffer(priceId);
  if (!offer) return null;
  const configured =
    offer.mode === "payment"
      ? getStripeLifetimeOffer(offer.tierId)
      : getStripeSubscriptionOffer(offer.tierId, offer.billingPeriod!);
  return configured.priceId === priceId ? offer.mode : null;
}

export const isApprovedCheckoutPriceId = (priceId: string) =>
  getApprovedCheckoutMode(priceId) !== null;
