export type JsonValue =
  | string
  | number
  | boolean
  | null
  | { [key: string]: JsonValue | undefined }
  | JsonValue[];

export const pricingPlanIntervals = ['day', 'week', 'month', 'year'] as const;
export const pricingTypes = ['one_time', 'recurring'] as const;
export const subscriptionStatuses = [
  'trialing',
  'active',
  'canceled',
  'incomplete',
  'incomplete_expired',
  'past_due',
  'unpaid',
  'paused',
] as const;
export const stripeWebhookEventStatuses = [
  'processing',
  'completed',
  'failed',
] as const;
export const onboardingEmailDeliveryStatuses = [
  'pending',
  'sending',
  'sent',
  'failed',
] as const;

export type PricingPlanInterval = (typeof pricingPlanIntervals)[number];
export type PricingType = (typeof pricingTypes)[number];
export type SubscriptionStatus = (typeof subscriptionStatuses)[number];
export type StripeWebhookEventStatus =
  (typeof stripeWebhookEventStatuses)[number];
export type OnboardingEmailDeliveryStatus =
  (typeof onboardingEmailDeliveryStatuses)[number];
