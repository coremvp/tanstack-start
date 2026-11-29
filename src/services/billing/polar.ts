import "@tanstack/react-start/server-only";

import { z } from "zod";
import type { models } from "@polar-sh/sdk/2026-10";

import {
  getPolarEnvironment,
  getPolarOrganizationId,
  getPolarProductId,
} from "@/config/payments";
import { lifetimeTiers } from "@/config/pricing.config";
import { PolarRepository } from "@/lib/db/repositories/polar.repository";
import { getPolar } from "@/lib/polar/client";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getErrorRedirect, getURL } from "@/utils/helpers";

import {
  findOrCreateGuestCheckoutUser,
  sendCheckoutOnboardingEmail,
} from "./onboarding";
import {
  polarCheckoutSchema,
  PolarEvidenceError,
  verifyPolarPurchase,
} from "./polar-evidence";
import type { CheckoutResponse } from "./checkout";
import { reconcilePolarSubscription } from "./polar-subscriptions";
import { findOwnedPolarCustomer } from "./polar-customer";
import { sendPurchaseConfirmation } from "./purchase-email";

const validRunId = z
  .string()
  .trim()
  .min(1)
  .max(128)
  .regex(/^[A-Za-z0-9_.:-]+$/);

export async function checkoutWithPolarLifetime(
  tierId: string,
  e2eRunId?: string,
): Promise<CheckoutResponse> {
  const tier = lifetimeTiers.find((candidate) => candidate.id === tierId);
  if (!tier)
    return {
      errorRedirect: getErrorRedirect(
        "/checkout/success",
        "Checkout unavailable.",
        "Select a configured lifetime offer.",
      ),
    };
  try {
    if (!process.env.POLAR_WEBHOOK_SECRET?.trim())
      throw new Error("Polar webhook is not configured.");
    const runId =
      e2eRunId === undefined ? undefined : validRunId.parse(e2eRunId);
    const environment = getPolarEnvironment();
    const organizationId = getPolarOrganizationId();
    const productId = getPolarProductId(tier.id);
    const polar = getPolar();
    const product = await polar.products.get(productId);
    if (
      product.id !== productId ||
      product.organization_id !== organizationId ||
      product.is_recurring ||
      product.is_archived
    )
      throw new PolarEvidenceError();
    // A single fixed catalog offer avoids silently choosing an ad-hoc/custom price.
    const activePrices = product.prices.filter((price) => !price.is_archived);
    if (
      activePrices.length !== 1 ||
      activePrices[0].amount_type !== "fixed" ||
      activePrices[0].source !== "catalog"
    )
      throw new PolarEvidenceError();
    const price = activePrices[0];
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    const buyer = error || user?.is_anonymous ? null : user;
    const customerId = buyer
      ? await findOwnedPolarCustomer(buyer.id, organizationId)
      : null;
    const checkout = await polar.checkouts.create({
      products: [productId],
      currency: price.price_currency as models.PresentmentCurrency,
      allow_discount_codes: true,
      allow_trial: false,
      ...(customerId
        ? { customer_id: customerId }
        : buyer
          ? { external_customer_id: buyer.id, customer_email: buyer.email }
          : {}),
      success_url: getURL("/checkout/success"),
      return_url: getURL("/pricing"),
      metadata: {
        purchaseEmailContract: "v1",
        ...(runId ? { e2eRunId: runId } : {}),
      },
    });
    const parsed = polarCheckoutSchema.parse(checkout);
    if (
      parsed.organization_id !== organizationId ||
      parsed.product_id !== productId ||
      parsed.product_price_id !== price.id ||
      parsed.amount !== price.price_amount ||
      parsed.currency !== price.price_currency ||
      parsed.product_price.is_archived
    )
      throw new PolarEvidenceError();
    const url = new URL(checkout.url);
    const expectedHost =
      environment === "sandbox" ? "sandbox.polar.sh" : "polar.sh";
    if (url.protocol !== "https:" || url.hostname !== expectedHost)
      throw new PolarEvidenceError();
    await PolarRepository.createCheckout({
      checkoutId: parsed.id,
      environment,
      organizationId,
      tierId: tier.id,
      productId,
      priceId: price.id,
      catalogAmount: price.price_amount,
      currency: price.price_currency,
      guest: !buyer,
      userId: buyer?.id ?? null,
      customerId,
      email: buyer?.email?.trim().toLowerCase() ?? null,
      e2eRunId: runId ?? null,
    });
    return { sessionId: parsed.id, checkoutUrl: url.toString() };
  } catch {
    return {
      errorRedirect: getErrorRedirect(
        "/checkout/success",
        "Checkout unavailable.",
        "Check the configured lifetime offer and payment provider.",
      ),
    };
  }
}

export const POLAR_SUBSCRIPTION_EVENTS = [
  "subscription.created",
  "subscription.updated",
  "subscription.active",
  "subscription.cycled",
  "subscription.canceled",
  "subscription.uncanceled",
  "subscription.revoked",
  "subscription.past_due",
  "subscription.paused",
  "subscription.resumed",
];

const notificationSchema = z.object({
  type: z.string(),
  data: z.object({ id: z.uuid() }),
});

export async function handlePolarWebhook(
  eventInput: unknown,
  webhookId: string,
) {
  const event = notificationSchema.safeParse(eventInput);
  if (!event.success)
    return { status: 200, body: { ok: false, rejected: true } };
  if (
    !["order.paid", "order.refunded", ...POLAR_SUBSCRIPTION_EVENTS].includes(
      event.data.type,
    )
  )
    return { status: 200, body: { ok: true, ignored: true } };
  if (!webhookId || webhookId.length > 256)
    return { status: 400, body: { ok: false } };
  const eventId = `${getPolarEnvironment()}:${webhookId}`;
  const claim = await PolarRepository.claimEvent(eventId, event.data.type);
  if (claim.status === "completed")
    return { status: 200, body: { ok: true, duplicate: true } };
  if (claim.status !== "claimed")
    return { status: 409, body: { ok: false, processing: true } };
  let failureCode = "provider_order_read";
  try {
    const polar = getPolar();
    if (POLAR_SUBSCRIPTION_EVENTS.includes(event.data.type)) {
      failureCode = "subscription_reconciliation";
      await reconcilePolarSubscription(event.data.data.id, event.data.type);
      await PolarRepository.finishEvent(eventId, claim.claimToken);
      return { status: 200, body: { ok: true } };
    }
    const order = await polar.orders.get(event.data.data.id);
    if (order.subscription_id) {
      failureCode = "subscription_reconciliation";
      const reconciled = await reconcilePolarSubscription(
        order.subscription_id,
        event.data.type,
        order,
      );
      if (event.data.type === "order.paid" && reconciled.purchaseConfirmation) {
        failureCode = "purchase_email_delivery";
        await sendPurchaseConfirmation({
          ...reconciled.purchaseConfirmation,
          guest: false,
          kind: "subscription",
        });
      }
      await PolarRepository.finishEvent(eventId, claim.claimToken);
      return { status: 200, body: { ok: true } };
    }
    if (!order.checkout_id) throw new PolarEvidenceError();
    failureCode = "checkout_binding_read";
    const saved = await PolarRepository.findCheckout(order.checkout_id);
    if (!saved) throw new PolarEvidenceError();
    failureCode = "provider_checkout_read";
    const checkout = await polar.checkouts.get(order.checkout_id);
    failureCode = "purchase_verification";
    const verified = verifyPolarPurchase(
      saved,
      order,
      checkout,
      getPolarEnvironment(),
    );
    if (event.data.type === "order.refunded") {
      // Stripe-equivalent policy: refunds never create or remove application access.
      if (!["refunded", "partially_refunded"].includes(verified.order.status))
        throw new PolarEvidenceError();
      failureCode = "event_completion";
      await PolarRepository.finishEvent(eventId, claim.claimToken);
      return {
        status: 200,
        body: { ok: true, refund: verified.order.status, access: "unchanged" },
      };
    }
    failureCode = "buyer_resolution";
    const userId =
      saved.userId ??
      (await findOrCreateGuestCheckoutUser(verified.order.customer.email));
    failureCode = "purchase_write";
    const purchase = await PolarRepository.recordPurchase({
      checkoutId: saved.checkoutId,
      orderId: verified.order.id,
      customerId: verified.order.customer_id,
      userId,
      email: verified.order.customer.email,
      purchasedAt: new Date(verified.order.created_at),
    });
    failureCode = "onboarding_delivery";
    if (checkout.metadata?.purchaseEmailContract === "v1") {
      await sendPurchaseConfirmation({
        checkoutSessionId: `polar:${saved.checkoutId}`,
        e2eRunId: saved.e2eRunId ?? undefined,
        email: verified.order.customer.email,
        guest: purchase.guest,
        kind: "lifetime",
      });
    } else if (purchase.guest)
      await sendCheckoutOnboardingEmail({
        checkoutSessionId: `polar:${saved.checkoutId}`,
        e2eRunId: saved.e2eRunId ?? undefined,
        email: verified.order.customer.email,
      });
    failureCode = "event_completion";
    await PolarRepository.finishEvent(eventId, claim.claimToken);
    return { status: 200, body: { ok: true } };
  } catch (error) {
    await PolarRepository.finishEvent(
      eventId,
      claim.claimToken,
      true,
      failureCode,
    );
    // Keep failed verification visible/retryable for operator correction/redelivery.
    throw error;
  }
}
