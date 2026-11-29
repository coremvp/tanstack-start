import "@tanstack/react-start/server-only";

import Stripe from "stripe";
import { sendPurchaseConfirmation } from "./purchase-email";
import {
  hasPurchaseEmailContract,
  confirmStripeSubscriptionPurchase,
} from "./stripe-purchase-email";
import { getApprovedCheckoutMode } from "@/config/stripe-catalog";

import { BillingRepository } from "@/lib/db/repositories/billing.repository";
import {
  STRIPE_WEBHOOK_EVENT_PROCESSING_TIMEOUT_SECONDS,
  STRIPE_WEBHOOK_EVENT_STATUS,
  StripeWebhookEventRepository,
} from "@/lib/db/repositories/stripe-webhook-event.repository";
import { createLogger } from "@/lib/logger";
import { emailService } from "@/services/email";
import {
  findOrCreateGuestCheckoutUser,
  sendCheckoutOnboardingEmail,
} from "./onboarding";
import { getURL, toDateTime } from "@/utils/helpers";
import { stripe } from "@/utils/stripe/config";
import {
  copyBillingDetailsToCustomer,
  deletePriceRecord,
  deleteProductRecord,
  manageSubscriptionStatusChange,
  upsertPriceRecord,
  upsertProductRecord,
} from "@/services/billing/service";

const logger = createLogger("StripeWebhookService");

export const relevantStripeWebhookEvents = new Set<Stripe.Event.Type>([
  "product.created",
  "product.updated",
  "product.deleted",
  "price.created",
  "price.updated",
  "price.deleted",
  "checkout.session.completed",
  "invoice.paid",
  "customer.subscription.created",
  "customer.subscription.updated",
  "customer.subscription.deleted",
]);

type WebhookClaimResult =
  | { status: "claimed" }
  | { status: "completed" }
  | { status: "processing" };

export type StripeWebhookHandleResult = {
  body: Record<string, unknown>;
  status: number;
};

const staleProcessingCutoff = (now: Date) =>
  new Date(
    now.getTime() - STRIPE_WEBHOOK_EVENT_PROCESSING_TIMEOUT_SECONDS * 1000,
  );

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return JSON.stringify(error);
};

export const claimStripeWebhookEvent = async (
  event: Pick<Stripe.Event, "id" | "type">,
  now = new Date(),
): Promise<WebhookClaimResult> => {
  const inserted = await StripeWebhookEventRepository.insertProcessing({
    eventId: event.id,
    eventType: event.type,
  });

  if (inserted) {
    return { status: "claimed" };
  }

  const existing = await StripeWebhookEventRepository.findByEventId(event.id);

  if (!existing) {
    throw new Error(`Stripe webhook event ${event.id} could not be claimed.`);
  }

  if (existing.status === STRIPE_WEBHOOK_EVENT_STATUS.completed) {
    return { status: "completed" };
  }

  if (existing.status === STRIPE_WEBHOOK_EVENT_STATUS.failed) {
    const reclaimed = await StripeWebhookEventRepository.reclaimFailed(
      event.id,
    );

    return reclaimed ? { status: "claimed" } : { status: "processing" };
  }

  if (existing.updatedAt <= staleProcessingCutoff(now)) {
    const reclaimed = await StripeWebhookEventRepository.reclaimStaleProcessing(
      event.id,
      staleProcessingCutoff(now),
    );

    return reclaimed ? { status: "claimed" } : { status: "processing" };
  }

  return { status: "processing" };
};

export const getCheckoutSessionEmail = (session: Stripe.Checkout.Session) => {
  const email = session.customer_details?.email ?? session.customer_email;

  if (!email) {
    throw new Error(`Checkout session ${session.id} is missing an email.`);
  }

  return email;
};

export const getStripeCustomerId = (session: Stripe.Checkout.Session) => {
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;

  if (!customerId) {
    throw new Error(
      `Checkout session ${session.id} is missing a Stripe customer.`,
    );
  }

  return customerId;
};

export const getPurchasedPriceId = async (session: Stripe.Checkout.Session) => {
  const metadataPriceId = session.metadata?.priceId?.trim();

  if (metadataPriceId) {
    return metadataPriceId;
  }

  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 1,
  });
  const firstLineItem = lineItems.data[0];
  const priceId =
    typeof firstLineItem?.price === "string"
      ? firstLineItem.price
      : firstLineItem?.price?.id;

  if (!priceId) {
    throw new Error(`Checkout session ${session.id} is missing a price.`);
  }

  return priceId;
};

const getCheckoutSessionSubscriptionId = (session: Stripe.Checkout.Session) => {
  const subscriptionId =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;

  if (!subscriptionId) {
    throw new Error(
      `Checkout session ${session.id} is missing a subscription.`,
    );
  }

  return subscriptionId;
};

const resolveCheckoutUser = async (session: Stripe.Checkout.Session) => {
  if (session.client_reference_id) {
    return {
      sendOnboardingEmail: false,
      userId: session.client_reference_id,
    };
  }

  const email = getCheckoutSessionEmail(session);
  const userId = await findOrCreateGuestCheckoutUser(email);

  return {
    email,
    sendOnboardingEmail: true,
    userId,
  };
};

const copyCheckoutBillingDetails = async (
  session: Stripe.Checkout.Session,
  userId: string,
) => {
  const paymentIntentId =
    typeof session.payment_intent === "string"
      ? session.payment_intent
      : session.payment_intent?.id;

  if (!paymentIntentId) {
    return;
  }

  const paymentIntent = await stripe.paymentIntents.retrieve(paymentIntentId, {
    expand: ["payment_method"],
  });
  const paymentMethod = paymentIntent.payment_method;

  if (
    paymentMethod &&
    typeof paymentMethod !== "string" &&
    paymentMethod.billing_details
  ) {
    await copyBillingDetailsToCustomer(userId, paymentMethod);
  }
};

const handleCheckoutSessionCompleted = async (
  session: Stripe.Checkout.Session,
  eventCreated: number,
) => {
  const newContract = hasPurchaseEmailContract(session);
  if (newContract) {
    session = await stripe.checkout.sessions.retrieve(session.id);
    if (
      !hasPurchaseEmailContract(session) ||
      session.status !== "complete" ||
      getApprovedCheckoutMode(session.metadata?.priceId ?? "") !== session.mode
    )
      throw new Error("Purchase email checkout binding did not match.");
    if (!["paid", "no_payment_required"].includes(session.payment_status))
      return;
  }
  const customerId = getStripeCustomerId(session);
  const priceId = await getPurchasedPriceId(session);
  const checkoutUser = await resolveCheckoutUser(session);

  await BillingRepository.upsertCustomer({
    userId: checkoutUser.userId,
    stripeCustomerId: customerId,
  });

  if (session.mode === "subscription") {
    const subscriptionId = getCheckoutSessionSubscriptionId(session);
    await manageSubscriptionStatusChange(subscriptionId, customerId, true);
    if (!newContract) {
      const email = getCheckoutSessionEmail(session);
      const emailResult = await emailService.sendSubscriptionWelcomeEmail({
        dashboardLink: getURL("/dashboard"),
        idempotencyKey: `subscription-welcome/${session.id}`,
        to: email,
      });

      if (!emailResult.success) {
        throw new Error(
          emailResult.error ?? "Failed to send subscription welcome email.",
        );
      }
    }
  } else if (session.mode === "payment") {
    await BillingRepository.upsertCustomer({
      userId: checkoutUser.userId,
      stripeCustomerId: customerId,
      priceId,
      purchasedAt: eventCreated ? toDateTime(eventCreated) : new Date(),
    });
    await copyCheckoutBillingDetails(session, checkoutUser.userId);
  } else {
    throw new Error(`Unsupported checkout session mode ${session.mode}.`);
  }

  if (newContract) {
    if (session.mode === "subscription") {
      const invoiceId =
        typeof session.invoice === "string"
          ? session.invoice
          : session.invoice?.id;
      if (!invoiceId)
        throw new Error("Purchase email subscription invoice is missing.");
      await confirmStripeSubscriptionPurchase(invoiceId);
    } else {
      await sendPurchaseConfirmation({
        checkoutSessionId: session.id,
        email: getCheckoutSessionEmail(session),
        guest: checkoutUser.sendOnboardingEmail,
        kind: "lifetime",
        e2eRunId: session.metadata?.e2eRunId,
      });
    }
  } else if (checkoutUser.sendOnboardingEmail && checkoutUser.email) {
    await sendCheckoutOnboardingEmail({
      checkoutSessionId:
        session.metadata?.checkoutSessionId?.trim() || session.id,
      e2eRunId: session.metadata?.e2eRunId?.trim() || undefined,
      email: checkoutUser.email,
    });
  }
};

const getStripeSubscriptionCustomerId = (subscription: Stripe.Subscription) => {
  const customerId =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;

  if (!customerId) {
    throw new Error(`Subscription ${subscription.id} is missing a customer.`);
  }

  return customerId;
};

const handleSubscriptionLifecycleEvent = async (
  subscription: Stripe.Subscription,
) => {
  const customerId = getStripeSubscriptionCustomerId(subscription);
  const customer = await BillingRepository.findCustomerByStripeId(customerId);

  if (!customer) {
    logger.warn("Skipping subscription event without customer mapping", {
      customerId,
      subscriptionId: subscription.id,
    });
    return;
  }

  await manageSubscriptionStatusChange(subscription.id, customerId, false);
};

const processStripeWebhookEvent = async (event: Stripe.Event) => {
  switch (event.type) {
    case "product.created":
    case "product.updated":
      await upsertProductRecord(event.data.object as Stripe.Product);
      break;
    case "product.deleted":
      await deleteProductRecord(event.data.object as Stripe.Product);
      break;
    case "price.created":
    case "price.updated":
      await upsertPriceRecord(event.data.object as Stripe.Price);
      break;
    case "price.deleted":
      await deletePriceRecord(event.data.object as Stripe.Price);
      break;
    case "invoice.paid":
      await confirmStripeSubscriptionPurchase(
        (event.data.object as Stripe.Invoice).id,
      );
      break;
    case "checkout.session.completed":
      await handleCheckoutSessionCompleted(
        event.data.object as Stripe.Checkout.Session,
        event.created,
      );
      break;
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await handleSubscriptionLifecycleEvent(
        event.data.object as Stripe.Subscription,
      );
      break;
    default:
      logger.warn("Ignoring unsupported Stripe event after verification", {
        eventType: event.type,
      });
  }
};

export const handleStripeWebhookEvent = async (
  event: Stripe.Event,
): Promise<StripeWebhookHandleResult> => {
  if (!relevantStripeWebhookEvents.has(event.type)) {
    return {
      body: { ignored: true, ok: true },
      status: 200,
    };
  }

  const claim = await claimStripeWebhookEvent(event);

  if (claim.status === "completed") {
    return {
      body: { duplicate: true, ok: true },
      status: 200,
    };
  }

  if (claim.status === "processing") {
    return {
      body: { ok: false, status: "processing" },
      status: 409,
    };
  }

  try {
    await processStripeWebhookEvent(event);
    await StripeWebhookEventRepository.markCompleted(event.id);
  } catch (error) {
    await StripeWebhookEventRepository.markFailed(event.id, error);
    logger.error("Failed processing Stripe webhook event", {
      error,
      eventId: event.id,
      eventType: event.type,
      message: getErrorMessage(error),
    });
    throw error;
  }

  return {
    body: { ok: true },
    status: 200,
  };
};
