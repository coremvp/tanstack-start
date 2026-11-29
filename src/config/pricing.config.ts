/**
 * Pricing Configuration
 *
 * Shared presentation only. Provider offer mappings are resolved by checkout.
 * Configure the offers you sell through the selected provider guide:
 * https://coremvp.com/en/docs/billing
 */

/**
 * How features appear on the pricing pages:
 * - a feature with a `value` (credits, support) shows on its plan card;
 * - a feature with `summary: true` appears once under "Every plan includes";
 * - every feature appears in the comparison table, in the order listed here.
 */
export type PricingFeature = {
  id: string;
  label: string;
  value?: string;
  href?: string;
  summary?: boolean;
};

const includedApplicationFeatures = [
  {
    id: "premium-content",
    label: "Access to restricted content",
    href: "/docs/customization/gating",
    summary: true,
  },
  {
    id: "confirmation-email",
    label: "Confirmation email",
    href: "/docs/features/email",
    summary: true,
  },
  { id: "docs", label: "Docs and guides", href: "/docs" },
  {
    id: "workspaces",
    label: "Personal and team workspaces",
    href: "/demo/dashboard",
  },
  {
    id: "projects",
    label: "Project management",
    href: "/demo/dashboard/projects",
  },
  {
    id: "members",
    label: "Member roles and invitations",
    href: "/demo/dashboard/organizations",
  },
] as const satisfies readonly PricingFeature[];

const includedSubscriptionFeatures = [
  {
    id: "billing-portal",
    label: "Customer billing portal",
    href: "/docs/features/payments#customer-portal",
    summary: true,
  },
  ...includedApplicationFeatures,
] as const satisfies readonly PricingFeature[];

export const lifetimeTiers = [
  {
    name: "Individual",
    id: "tier-individual",
    price: "$299",
    billingLabel: "lifetime",
    description: "For your first product and first customers.",
    features: [
      ...includedApplicationFeatures,
    ],
    featured: true,
  },
  {
    name: "Team",
    id: "tier-enterprise",
    price: "$799",
    billingLabel: "lifetime",
    description: "For a team running several products.",
    features: [
      ...includedApplicationFeatures,
    ],
    featured: false,
  },
] as const;

export const subscriptionTiers = [
  {
    name: "Starter",
    id: "tier-starter",
    priceMonthly: "$15",
    priceYearly: "$150",
    description: "For your first product and first customers.",
    features: [
      { id: "credits", label: "Credits", value: "5,000" },
      ...includedSubscriptionFeatures,
    ],
    featured: false,
  },
  {
    name: "Pro",
    id: "tier-pro",
    priceMonthly: "$65",
    priceYearly: "$650",
    description: "For products serving a growing customer base.",
    features: [
      { id: "credits", label: "Credits", value: "100,000" },
      ...includedSubscriptionFeatures,
    ],
    featured: true,
  },
  {
    name: "Business",
    id: "tier-business",
    priceMonthly: "$285",
    priceYearly: "$2,850",
    description: "For high usage across several products.",
    features: [
      { id: "credits", label: "Credits", value: "500,000" },
      ...includedSubscriptionFeatures,
    ],
    featured: false,
  },
] as const;

export const subscriptionBillingPeriods = {
  monthly: {
    label: "Monthly",
    interval: "/month",
    priceKey: "priceMonthly",
  },
  yearly: {
    label: "Yearly",
    interval: "/year",
    priceKey: "priceYearly",
  },
} as const;

export const formatPrice = (price: string) => {
  return price.startsWith("$") ? price : `$${price}`;
};

export type LifetimeTier = (typeof lifetimeTiers)[number];
export type SubscriptionTier = (typeof subscriptionTiers)[number];
export type SubscriptionBillingPeriod = keyof typeof subscriptionBillingPeriods;

export const getSubscriptionPrice = (
  tier: SubscriptionTier,
  billingPeriod: SubscriptionBillingPeriod,
) => {
  const period = subscriptionBillingPeriods[billingPeriod];

  return {
    amount: tier[period.priceKey],
    interval: period.interval,
  };
};

type SubscriptionPriceAmounts = {
  priceMonthly: string;
  priceYearly: string;
};

const priceAmount = (price: string) => Number(price.replace(/[$,]/g, ""));
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const getSubscriptionPriceDisplay = (
  tier: SubscriptionPriceAmounts,
  billingPeriod: SubscriptionBillingPeriod,
) => ({
  amount:
    billingPeriod === "yearly"
      ? usd.format(priceAmount(tier.priceYearly) / 12)
      : tier.priceMonthly,
  interval: "/month",
  billingNote:
    billingPeriod === "yearly"
      ? `Billed ${tier.priceYearly} yearly.`
      : `Billed ${tier.priceMonthly} monthly.`,
});

export const getSubscriptionSavingsLabel = (
  tiers: readonly SubscriptionPriceAmounts[],
) => {
  if (tiers.length === 0) return null;
  const monthsSaved = Math.min(
    ...tiers.map(
      (tier) =>
        12 - priceAmount(tier.priceYearly) / priceAmount(tier.priceMonthly),
    ),
  );
  if (!Number.isFinite(monthsSaved) || monthsSaved <= 0) return null;
  if (Number.isInteger(monthsSaved)) {
    return `Save ${monthsSaved} ${monthsSaved === 1 ? "month" : "months"}`;
  }
  const percentSaved = Math.floor((monthsSaved / 12) * 100);
  return percentSaved > 0 ? `Save ${percentSaved}%` : null;
};
