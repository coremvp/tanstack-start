import { z } from "zod";

import type { PolarCheckout } from "@/lib/db/models/polar";

const id = z.uuid();
const money = z.number().int().nonnegative().max(2_147_483_647);
const email = z.email().transform((value) => value.trim().toLowerCase());

export const polarFixedPriceSchema = z.object({
  id,
  product_id: id,
  source: z.literal("catalog"),
  amount_type: z.literal("fixed"),
  price_currency: z.string().regex(/^[a-z]{3}$/),
  price_amount: money,
  is_archived: z.boolean(),
});

export const polarCheckoutSchema = z.object({
  id,
  organization_id: id,
  product_id: id,
  product_price_id: id,
  product_price: polarFixedPriceSchema,
  product: z.object({ id, is_recurring: z.literal(false) }),
  status: z.enum(["open", "expired", "confirmed", "succeeded", "failed"]),
  amount: money,
  currency: z.string(),
  discount_amount: money,
  net_amount: money,
  tax_amount: money.nullable(),
  tax_behavior: z.enum(["inclusive", "exclusive"]).nullable(),
  total_amount: money,
  customer_id: id.nullable(),
  customer_email: email.nullable(),
  external_customer_id: z.string().nullable(),
  subscription_id: z.null(),
});

const orderSchema = z.object({
  id,
  checkout_id: id,
  customer_id: id,
  customer: z.object({
    id,
    organization_id: id,
    external_id: z.string().nullable(),
    email,
  }),
  product_id: id,
  billing_reason: z.literal("purchase"),
  subscription_id: z.null(),
  status: z.enum(["paid", "partially_refunded", "refunded"]),
  paid: z.literal(true),
  currency: z.string(),
  subtotal_amount: money,
  discount_amount: money,
  net_amount: money,
  tax_amount: money,
  total_amount: money,
  items: z
    .array(z.object({ product_price_id: id, proration: z.literal(false) }))
    .length(1),
  created_at: z.iso.datetime({ offset: true }),
});

export class PolarEvidenceError extends Error {
  constructor() {
    super("Polar purchase evidence did not match the approved checkout.");
  }
}

const assertEvidence: (condition: unknown) => asserts condition = (
  condition,
) => {
  if (!condition) throw new PolarEvidenceError();
};

/** Used both to fulfil paid orders and to detect refunds. */
export const verifyPolarPurchase = (
  saved: PolarCheckout,
  orderInput: unknown,
  checkoutInput: unknown,
  environment: string,
) => {
  const orderResult = orderSchema.safeParse(orderInput);
  const checkoutResult = polarCheckoutSchema.safeParse(checkoutInput);
  if (!orderResult.success || !checkoutResult.success)
    throw new PolarEvidenceError();
  const order = orderResult.data;
  const checkout = checkoutResult.data;
  assertEvidence(
    saved.environment === environment &&
      saved.purpose === "lifetime" &&
      checkout.id === saved.checkoutId &&
      order.checkout_id === saved.checkoutId &&
      checkout.organization_id === saved.organizationId &&
      order.customer.organization_id === saved.organizationId &&
      order.customer.id === order.customer_id &&
      checkout.customer_id === order.customer_id &&
      checkout.customer_email === order.customer.email &&
      checkout.product_id === saved.productId &&
      checkout.product.id === saved.productId &&
      order.product_id === saved.productId &&
      checkout.product_price_id === saved.priceId &&
      checkout.product_price.id === saved.priceId &&
      order.items[0].product_price_id === saved.priceId &&
      checkout.product_price.product_id === saved.productId &&
      checkout.product_price.price_amount === saved.catalogAmount &&
      checkout.product_price.price_currency === saved.currency &&
      checkout.amount === saved.catalogAmount &&
      checkout.currency === saved.currency &&
      order.currency === saved.currency &&
      checkout.status === "succeeded" &&
      order.subtotal_amount === checkout.amount &&
      order.discount_amount === checkout.discount_amount &&
      order.net_amount === checkout.net_amount &&
      order.tax_amount === checkout.tax_amount &&
      order.total_amount === checkout.total_amount &&
      order.net_amount + order.tax_amount === order.total_amount &&
      order.discount_amount <= order.subtotal_amount,
  );
  assertEvidence(
    checkout.tax_behavior === "inclusive"
      ? order.total_amount === order.subtotal_amount - order.discount_amount
      : (checkout.tax_behavior === "exclusive" ||
          (checkout.tax_behavior === null && order.tax_amount === 0)) &&
          order.net_amount === order.subtotal_amount - order.discount_amount,
  );
  if (!saved.guest) {
    assertEvidence(
      saved.userId &&
        saved.email &&
        (checkout.external_customer_id === saved.userId ||
          (checkout.external_customer_id === null &&
            saved.customerId === checkout.customer_id)) &&
        (order.customer.external_id === saved.userId ||
          (order.customer.external_id === null &&
            saved.customerId === order.customer_id)) &&
        order.customer.email === saved.email.toLowerCase(),
    );
  }
  if (saved.orderId) assertEvidence(saved.orderId === order.id);
  if (saved.customerId) assertEvidence(saved.customerId === order.customer_id);
  if (saved.guest && saved.email)
    assertEvidence(saved.email.toLowerCase() === order.customer.email);
  return { order, checkout };
};
