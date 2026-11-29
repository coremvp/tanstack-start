import { z } from "zod";

import type { PolarCheckout } from "@/lib/db/models/polar";
import type {
  PolarRecurringOffer,
  PolarSubscription,
} from "@/lib/db/models/polar-subscriptions";
import type { PolarFundingCandidate } from "./polar-subscription-policy";
import { PolarEvidenceError, polarFixedPriceSchema } from "./polar-evidence";

const id = z.uuid();
const date = z.iso.datetime({ offset: true });
const amount = z.number().int().min(-2_147_483_647).max(2_147_483_647);
const discountSchema = z.discriminatedUnion("type", [
  z.object({
    id,
    organization_id: id,
    type: z.literal("percentage"),
    basis_points: z.number().int().min(0).max(10000),
  }),
  z.object({
    id,
    organization_id: id,
    type: z.literal("fixed"),
    amount: amount.nonnegative(),
    currency: z.string(),
    amounts: z.record(z.string(), amount.nonnegative()).optional(),
  }),
]);
export const polarSubscriptionSchema = z.object({
  id,
  checkout_id: id.nullable(),
  customer_id: id,
  product_id: id,
  created_at: date,
  modified_at: date.nullable(),
  status: z.enum([
    "incomplete",
    "incomplete_expired",
    "trialing",
    "active",
    "past_due",
    "canceled",
    "unpaid",
    "paused",
  ]),
  amount: amount.nonnegative(),
  currency: z.string(),
  recurring_interval: z.enum(["month", "year"]),
  recurring_interval_count: z.literal(1),
  current_period_start: date,
  current_period_end: date,
  trial_start: date.nullable(),
  trial_end: date.nullable(),
  cancel_at_period_end: z.boolean(),
  ends_at: date.nullable(),
  ended_at: date.nullable(),
  customer: z.object({
    id,
    organization_id: id,
    external_id: z.string().nullable().optional(),
    email: z.email().nullable().optional(),
  }),
  product: z.object({
    id,
    organization_id: id,
    is_recurring: z.literal(true),
    is_archived: z.boolean(),
    recurring_interval: z.enum(["month", "year"]),
    recurring_interval_count: z.literal(1),
    name: z.string(),
    description: z.string().nullable(),
  }),
  prices: z.array(polarFixedPriceSchema).length(1),
});
export type VerifiedPolarSubscription = z.infer<typeof polarSubscriptionSchema>;

const recurringOrderSchema = z.object({
  id,
  subscription_id: id,
  customer_id: id,
  product_id: id,
  checkout_id: id.nullable(),
  created_at: date,
  billing_reason: z.enum([
    "subscription_create",
    "subscription_cycle",
    "subscription_update",
  ]),
  paid: z.literal(true),
  status: z.enum(["paid", "partially_refunded", "refunded"]),
  currency: z.string(),
  subtotal_amount: amount,
  discount_amount: amount.nonnegative(),
  net_amount: amount,
  tax_amount: amount,
  total_amount: amount,
  discount_id: id.nullable().optional(),
  discount: discountSchema.nullable().optional(),
  customer: z.object({ id, organization_id: id }),
  items: z
    .array(
      z.object({
        id,
        product_price_id: id.nullable(),
        proration: z.boolean(),
        amount,
        tax_amount: amount,
        start_timestamp: date.nullable(),
        end_timestamp: date.nullable(),
      }),
    )
    .min(1)
    .max(20),
});

export function requirePolarEvidence(condition: unknown): asserts condition {
  if (!condition) throw new PolarEvidenceError();
}

export function verifyPolarSubscriptionIdentity(
  saved: PolarCheckout,
  subscription: VerifiedPolarSubscription,
  existing: PolarSubscription | null,
  environment: string,
) {
  requirePolarEvidence(
    saved.purpose === "subscription" &&
      !saved.guest &&
      saved.userId &&
      saved.email &&
      saved.environment === environment,
  );
  requirePolarEvidence(
    subscription.customer_id === subscription.customer.id &&
      subscription.customer.organization_id === saved.organizationId &&
      subscription.product.organization_id === saved.organizationId &&
      subscription.product_id === subscription.product.id,
  );
  requirePolarEvidence(
    subscription.customer.external_id === saved.userId ||
      (subscription.customer.external_id == null &&
        (saved.customerId === subscription.customer_id ||
          existing?.customerId === subscription.customer_id)),
  );
  if (existing)
    requirePolarEvidence(
      existing.environment === environment &&
        existing.organizationId === saved.organizationId &&
        existing.userId === saved.userId &&
        existing.customerId === subscription.customer_id &&
        existing.checkoutId === saved.checkoutId,
    );
  else requirePolarEvidence(subscription.checkout_id === saved.checkoutId);
  if (saved.customerId)
    requirePolarEvidence(saved.customerId === subscription.customer_id);
  if (saved.subscriptionId)
    requirePolarEvidence(saved.subscriptionId === subscription.id);
  requirePolarEvidence(
    new Date(subscription.current_period_start) <
      new Date(subscription.current_period_end),
  );
}

export function verifyPolarFunding(
  orderInput: unknown,
  subscription: VerifiedPolarSubscription,
  offer: PolarRecurringOffer,
  saved: PolarCheckout,
): PolarFundingCandidate | null {
  const parsed = recurringOrderSchema.safeParse(orderInput);
  if (!parsed.success) throw new PolarEvidenceError();
  const order = parsed.data;
  requirePolarEvidence(
    order.subscription_id === subscription.id &&
      order.customer_id === subscription.customer_id &&
      order.customer.id === order.customer_id &&
      order.customer.organization_id === saved.organizationId &&
      order.product_id === offer.productId &&
      order.currency === offer.currency,
  );
  if (order.billing_reason === "subscription_create")
    requirePolarEvidence(order.checkout_id === saved.checkoutId);
  requirePolarEvidence(
    order.net_amount + order.tax_amount === order.total_amount &&
      (order.subtotal_amount - order.discount_amount === order.net_amount ||
        order.subtotal_amount - order.discount_amount === order.total_amount),
  );
  requirePolarEvidence(
    order.items.reduce((sum, item) => sum + item.amount, 0) ===
      order.subtotal_amount,
  );
  // Polar trial orders are paid zero orders without fixed-price line identity.
  if (
    order.items.every(
      (item) => item.product_price_id === null && item.amount === 0,
    ) &&
    order.total_amount === 0
  )
    return null;
  const discount = order.discount;
  // Product-change prorations embed their discount in item.amount; the order's
  // discount_amount can therefore be zero. The applied order discount, scoped
  // to this organization and identified by discount_id, must cover the offer.
  const verifiedFullDiscount = Boolean(
    discount &&
      order.discount_id === discount.id &&
      discount.organization_id === saved.organizationId &&
      (discount.type === "percentage"
        ? discount.basis_points === 10000
        : (discount.amounts?.[offer.currency] ??
            (discount.currency === offer.currency ? discount.amount : 0)) >=
          offer.catalogAmount),
  );
  const debits = order.items.filter(
    (item) =>
      item.product_price_id === offer.priceId &&
      (item.amount > 0 ||
        (item.amount === 0 &&
          (order.discount_amount > 0 ||
            (order.billing_reason === "subscription_update" &&
              item.proration &&
              verifiedFullDiscount)))),
  );
  requirePolarEvidence(
    debits.length === 1 &&
      !order.items.some(
        (item) => item.amount > 0 && item.product_price_id !== offer.priceId,
      ),
  );
  const item = debits[0];
  requirePolarEvidence(
    item.start_timestamp &&
      item.end_timestamp &&
      item.amount <= offer.catalogAmount,
  );
  if (order.billing_reason !== "subscription_update")
    requirePolarEvidence(
      !item.proration && item.amount === offer.catalogAmount,
    );
  const from = new Date(item.start_timestamp);
  const through = new Date(item.end_timestamp);
  requirePolarEvidence(from < through);
  return {
    from,
    through,
    orderId: order.id,
    itemId: item.id,
    orderCreatedAt: new Date(order.created_at),
    offer,
  };
}
