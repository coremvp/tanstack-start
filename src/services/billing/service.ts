import '@tanstack/react-start/server-only';

import Stripe from "stripe";

import {
  getApprovedCheckoutMode,
  type ApprovedCheckoutMode,
} from "@/config/stripe-catalog";
import { BillingRepository } from "@/lib/db/repositories/billing.repository";
import { UserRepository } from "@/lib/db/repositories/user.repository";
import type { NewPrice, NewProduct, NewSubscription } from "@/lib/db/models";
import type { JsonValue } from "@/lib/db/types";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  calculateTrialEndUnixTimestamp,
  getErrorRedirect,
  getURL,
  toDateTime,
} from "@/utils/helpers";
import { stripe } from "@/utils/stripe/config";
import { createLogger } from "@/lib/logger";

const TRIAL_PERIOD_DAYS = 0;
const CHECKOUT_E2E_RUN_ID_PATTERN = /^[A-Za-z0-9_.:-]+$/;
const PRICE_PRODUCT_FOREIGN_KEY_CONSTRAINTS = new Set([
  "prices_product_id_fkey",
  "prices_product_id_products_id_fk",
]);

import type { CheckoutResponse } from "./checkout";

type CheckoutOptions = {
  e2eRunId?: string;
};

const logger = createLogger("BillingService");

export async function checkoutWithStripe(
  priceId: string,
  redirectPath: string = "/account",
  options: CheckoutOptions = {},
): Promise<CheckoutResponse> {
  try {
    const normalizedPriceId = priceId.trim();
    const checkoutMode = getApprovedCheckoutMode(normalizedPriceId);

    if (!checkoutMode) {
      throw new Error("Could not find the requested price.");
    }

    const e2eRunId = normalizeCheckoutE2eRunId(options.e2eRunId);
    const [user, priceData] = await Promise.all([
      getOptionalCheckoutUser(),
      findOrSyncCheckoutPrice(normalizedPriceId),
    ]);

    assertCheckoutPriceType(priceData, checkoutMode);

    if (checkoutMode === "subscription" && !user) {
      throw new Error("Sign in before starting a subscription.");
    }

    const metadata = {
      purchaseEmailContract: priceData.trialPeriodDays
        ? "trial-v1"
        : "immediate-v1",
      checkoutMode,
      priceId: priceData.id,
      ...(e2eRunId ? { e2eRunId } : {}),
      ...(user?.id ? { userId: user.id } : {}),
    };

    const params: Stripe.Checkout.SessionCreateParams = {
      allow_promotion_codes: true,
      billing_address_collection: "required",
      cancel_url: getURL(),
      line_items: [
        {
          price: priceData.id,
          quantity: 1,
        },
      ],
      metadata,
      mode: checkoutMode,
      success_url: buildCheckoutSuccessUrl(redirectPath),
    };

    if (user) {
      let customer: string;

      try {
        customer = await createOrRetrieveCustomer({
          uuid: user.id,
          email: user.email ?? "",
        });
      } catch (err) {
        console.error("Customer creation error:", err);
        throw new Error("Unable to access customer record.");
      }

      params.client_reference_id = user.id;
      params.customer = customer;
      params.customer_update = {
        address: "auto",
      };
    } else if (checkoutMode === "payment") {
      params.customer_creation = "always";
    }

    if (checkoutMode === "subscription") {
      params.subscription_data = {
        metadata,
        trial_end: calculateTrialEndUnixTimestamp(priceData.trialPeriodDays),
      };
    } else {
      params.payment_intent_data = {
        metadata,
      };
    }

    const session = await stripe.checkout.sessions.create(params);

    if (!session) {
      throw new Error("Unable to create checkout session.");
    }

    await stripe.checkout.sessions.update(session.id, {
      metadata: {
        ...metadata,
        checkoutSessionId: session.id,
      },
    });

    logger.info("Successfully created checkout session", {
      sessionId: session.id,
      customerId: params.customer,
      checkoutMode,
      guestCheckout: !user,
      priceId: normalizedPriceId,
    });

    return { sessionId: session.id, checkoutUrl: session.url };
  } catch (error) {
    if (error instanceof Error) {
      return {
        errorRedirect: getErrorRedirect(
          redirectPath,
          error.message,
          "Please try again later or contact a system administrator.",
        ),
      };
    }

    return {
      errorRedirect: getErrorRedirect(
        redirectPath,
        "An unknown error occurred.",
        "Please try again later or contact a system administrator.",
      ),
    };
  }
}

const normalizeCheckoutE2eRunId = (e2eRunId: string | undefined) => {
  const normalized = e2eRunId?.trim();

  if (!normalized) {
    return undefined;
  }

  if (
    normalized.length > 128 ||
    !CHECKOUT_E2E_RUN_ID_PATTERN.test(normalized)
  ) {
    throw new Error("Invalid checkout run identifier.");
  }

  return normalized;
};

const getOptionalCheckoutUser = async () => {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error || !user) {
      return null;
    }

    return user;
  } catch {
    return null;
  }
};

const buildCheckoutSuccessUrl = (redirectPath: string) => {
  const successUrl = getURL(redirectPath);
  const separator = successUrl.includes("?") ? "&" : "?";

  return `${successUrl}${separator}session_id={CHECKOUT_SESSION_ID}`;
};

const syncStripePriceToCatalog = async (priceId: string) => {
  const stripePrice = await stripe.prices.retrieve(priceId, {
    expand: ["product"],
  });
  const stripeProduct =
    typeof stripePrice.product === "string"
      ? await stripe.products.retrieve(stripePrice.product)
      : stripePrice.product;

  if ("deleted" in stripeProduct && stripeProduct.deleted) {
    throw new Error(`Stripe product is deleted for price ${priceId}.`);
  }

  await BillingRepository.upsertProduct({
    id: stripeProduct.id,
    active: stripeProduct.active,
    name: stripeProduct.name,
    description: stripeProduct.description ?? null,
    image: stripeProduct.images?.[0] ?? null,
    metadata: stripeProduct.metadata as JsonValue,
  });

  return await BillingRepository.upsertPrice({
    id: stripePrice.id,
    productId: stripeProduct.id,
    active: stripePrice.active,
    currency: stripePrice.currency,
    unitAmount: stripePrice.unit_amount ?? null,
    metadata: stripePrice.metadata as JsonValue,
    description: stripePrice.nickname ?? null,
    type: stripePrice.type,
    interval: stripePrice.recurring?.interval ?? null,
    intervalCount: stripePrice.recurring?.interval_count ?? null,
    trialPeriodDays: stripePrice.recurring?.trial_period_days ?? 0,
  });
};

const findOrSyncCheckoutPrice = async (priceId: string) => {
  const price = await BillingRepository.findPriceById(priceId);

  if (price) {
    return price;
  }

  logger.warn(
    "Checkout price missing from local catalog, syncing from Stripe",
    {
      priceId,
    },
  );

  try {
    return await syncStripePriceToCatalog(priceId);
  } catch (error) {
    logger.error("Failed to sync missing checkout price from Stripe", {
      error,
      priceId,
    });
    throw new Error("Could not find the requested price.");
  }
};

const assertCheckoutPriceType = (
  price: Awaited<ReturnType<typeof findOrSyncCheckoutPrice>>,
  checkoutMode: ApprovedCheckoutMode,
) => {
  if (checkoutMode === "payment" && price.type !== "one_time") {
    logger.warn("Rejected checkout price with mismatched catalog type", {
      expectedMode: checkoutMode,
      priceId: price.id,
      type: price.type,
    });
    throw new Error("Could not find the requested price.");
  }

  if (checkoutMode === "subscription" && price.type !== "recurring") {
    logger.warn("Rejected checkout price with mismatched catalog type", {
      expectedMode: checkoutMode,
      priceId: price.id,
      type: price.type,
    });
    throw new Error("Could not find the requested price.");
  }
};

export const upsertProductRecord = async (product: Stripe.Product) => {
  const productData: NewProduct = {
    id: product.id,
    active: product.active,
    name: product.name,
    description: product.description ?? null,
    image: product.images?.[0] ?? null,
    metadata: product.metadata,
  };

  await BillingRepository.upsertProduct(productData);
};

const getStringProperty = (value: unknown, key: string): string | undefined => {
  if (!value || typeof value !== "object") return undefined;

  const item = (value as Record<string, unknown>)[key];
  return typeof item === "string" ? item : undefined;
};

const getCause = (value: unknown): unknown => {
  if (!value || typeof value !== "object") return undefined;

  return (value as { cause?: unknown }).cause;
};

const isMissingPriceProductForeignKeyError = (error: unknown) => {
  let current: unknown = error;
  let sawForeignKeyViolationWithoutConstraint = false;

  for (let depth = 0; current && depth < 8; depth += 1) {
    const code = getStringProperty(current, "code");
    const constraintName =
      getStringProperty(current, "constraint_name") ??
      getStringProperty(current, "constraintName") ??
      getStringProperty(current, "constraint");

    if (code === "23503") {
      if (constraintName) {
        return PRICE_PRODUCT_FOREIGN_KEY_CONSTRAINTS.has(constraintName);
      }

      sawForeignKeyViolationWithoutConstraint = true;
    }

    current = getCause(current);
  }

  if (sawForeignKeyViolationWithoutConstraint) return true;

  return (
    error instanceof Error &&
    error.message.toLowerCase().includes("foreign key constraint")
  );
};

export const upsertPriceRecord = async (
  price: Stripe.Price,
  retryCount = 0,
  maxRetries = 3,
) => {
  const priceData: NewPrice = {
    id: price.id,
    productId: typeof price.product === "string" ? price.product : "",
    active: price.active,
    currency: price.currency,
    type: price.type,
    unitAmount: price.unit_amount ?? null,
    interval: price.recurring?.interval ?? null,
    intervalCount: price.recurring?.interval_count ?? null,
    trialPeriodDays: price.recurring?.trial_period_days ?? TRIAL_PERIOD_DAYS,
    description: null,
    metadata: null,
  };

  try {
    await BillingRepository.upsertPrice(priceData);
  } catch (error) {
    if (isMissingPriceProductForeignKeyError(error)) {
      if (retryCount >= maxRetries) {
        console.error(
          `Price insert/update failed after ${maxRetries} retries: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
        throw new Error(
          `Price insert/update failed after ${maxRetries} retries: ${
            error instanceof Error ? error.message : String(error)
          }`,
        );
      }

      if (typeof price.product === "string") {
        const product = await stripe.products.retrieve(price.product);
        if (!product.deleted) {
          await upsertProductRecord(product);
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 2000));
      await upsertPriceRecord(price, retryCount + 1, maxRetries);
    } else {
      throw error;
    }
  }
};

export const deleteProductRecord = async (product: Stripe.Product) => {
  await BillingRepository.deleteProduct(product.id);
};

export const deletePriceRecord = async (price: Stripe.Price) => {
  await BillingRepository.deletePrice(price.id);
};

const createCustomerInStripe = async (uuid: string, email: string) => {
  logger.debug("Creating new customer in Stripe", { uuid, email });
  const customerData = { metadata: { supabaseUUID: uuid }, email };
  const newCustomer = await stripe.customers.create(customerData);

  if (!newCustomer) {
    console.error("Stripe customer creation failed.");
    throw new Error("Stripe customer creation failed.");
  }

  return newCustomer.id;
};

export const createOrRetrieveCustomer = async ({
  email,
  uuid,
}: {
  email: string;
  uuid: string;
}) => {
  const existingCustomer = await BillingRepository.findCustomerByUserId(uuid);

  let stripeCustomerId: string | undefined;

  if (existingCustomer?.stripeCustomerId) {
    const existingStripeCustomer = await stripe.customers.retrieve(
      existingCustomer.stripeCustomerId,
    );
    stripeCustomerId = existingStripeCustomer.id;
  } else {
    const stripeCustomers = await stripe.customers.list({ email });
    stripeCustomerId =
      stripeCustomers.data.length > 0 ? stripeCustomers.data[0].id : undefined;
  }

  const stripeIdToInsert =
    stripeCustomerId ?? (await createCustomerInStripe(uuid, email));

  if (!stripeIdToInsert) {
    throw new Error("Stripe customer creation failed.");
  }

  if (existingCustomer && stripeCustomerId) {
    if (existingCustomer.stripeCustomerId !== stripeCustomerId) {
      console.warn(
        "Customer record mismatched Stripe ID. Updating Postgres record.",
      );
      await BillingRepository.updateCustomerStripeId(uuid, stripeCustomerId);
    }

    return stripeCustomerId;
  }

  const upsertedCustomer = await BillingRepository.upsertCustomer({
    userId: uuid,
    stripeCustomerId: stripeIdToInsert,
  });

  if (!upsertedCustomer?.stripeCustomerId) {
    throw new Error("Customer record creation failed.");
  }

  return upsertedCustomer.stripeCustomerId;
};

export const copyBillingDetailsToCustomer = async (
  uuid: string,
  paymentMethod: Stripe.PaymentMethod,
) => {
  const customer = paymentMethod.customer as string;
  const { name, phone, address } = paymentMethod.billing_details;

  if (!name || !phone || !address) return;

  const sanitizedAddress: Stripe.AddressParam = {
    city: address.city ?? undefined,
    country: address.country ?? undefined,
    line1: address.line1 ?? undefined,
    line2: address.line2 ?? undefined,
    postal_code: address.postal_code ?? undefined,
    state: address.state ?? undefined,
  };

  await stripe.customers.update(customer, {
    name,
    phone,
    address: sanitizedAddress,
  });

  await UserRepository.updateBillingDetails(uuid, {
    billingAddress: address as unknown as JsonValue,
    paymentMethod: paymentMethod[paymentMethod.type] as unknown as JsonValue,
  });
};

export const manageSubscriptionStatusChange = async (
  subscriptionId: string,
  customerId: string,
  createAction = false,
) => {
  logger.debug("Managing subscription status change", {
    subscriptionId,
    customerId,
    createAction,
  });

  const customerData =
    await BillingRepository.findCustomerByStripeId(customerId);

  if (!customerData) {
    throw new Error(
      "Could not find a customer record for the Stripe customer.",
    );
  }

  const uuid = customerData.userId;

  const subscriptionResponse = await stripe.subscriptions.retrieve(
    subscriptionId,
    {
      expand: ["default_payment_method"],
    },
  );

  type SubscriptionStatus =
    | "trialing"
    | "active"
    | "canceled"
    | "incomplete"
    | "incomplete_expired"
    | "past_due"
    | "unpaid"
    | "paused";

  const subscription = subscriptionResponse as unknown as {
    billing_cycle_anchor?: number;
    id: string;
    metadata: Record<string, string>;
    status: SubscriptionStatus;
    items: {
      data: Array<{
        current_period_end?: number;
        current_period_start?: number;
        price: { id: string };
      }>;
    };
    quantity?: number;
    cancel_at_period_end: boolean;
    cancel_at: number | null;
    canceled_at: number | null;
    current_period_start?: number | null;
    current_period_end?: number | null;
    created: number;
    ended_at: number | null;
    start_date?: number;
    trial_start: number | null;
    trial_end: number | null;
    default_payment_method?: Stripe.PaymentMethod;
  };

  const firstSubscriptionItem = subscription.items.data[0];

  if (!firstSubscriptionItem) {
    throw new Error("Subscription is missing its first line item.");
  }

  const currentPeriodStartUnix =
    subscription.current_period_start ??
    firstSubscriptionItem.current_period_start ??
    subscription.start_date ??
    subscription.billing_cycle_anchor ??
    subscription.created;

  const currentPeriodEndUnix =
    subscription.current_period_end ??
    firstSubscriptionItem.current_period_end ??
    subscription.trial_end ??
    subscription.billing_cycle_anchor ??
    subscription.created;

  const subscriptionData: NewSubscription = {
    id: subscription.id,
    userId: uuid,
    metadata: subscription.metadata,
    status: subscription.status,
    priceId: firstSubscriptionItem.price.id,
    quantity: subscription.quantity,
    cancelAtPeriodEnd: subscription.cancel_at_period_end,
    cancelAt: subscription.cancel_at
      ? toDateTime(subscription.cancel_at)
      : null,
    canceledAt: subscription.canceled_at
      ? toDateTime(subscription.canceled_at)
      : null,
    currentPeriodStart: toDateTime(currentPeriodStartUnix),
    currentPeriodEnd: toDateTime(currentPeriodEndUnix),
    created: toDateTime(subscription.created),
    endedAt: subscription.ended_at ? toDateTime(subscription.ended_at) : null,
    trialStart: subscription.trial_start
      ? toDateTime(subscription.trial_start)
      : null,
    trialEnd: subscription.trial_end
      ? toDateTime(subscription.trial_end)
      : null,
  };

  const storedSubscription =
    await BillingRepository.upsertSubscription(subscriptionData);

  logger.info("Successfully updated subscription", {
    subscriptionId,
    customerId,
    status: subscription.status,
  });

  const defaultPaymentMethod = subscription.default_payment_method;

  if (createAction && defaultPaymentMethod?.billing_details) {
    await copyBillingDetailsToCustomer(uuid, defaultPaymentMethod);
  }
  return storedSubscription;
};

const resolveCheckoutPriceId = async (session: Stripe.Checkout.Session) => {
  const metadataPriceId = session.metadata?.priceId;

  if (metadataPriceId) {
    return metadataPriceId;
  }

  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, {
    limit: 1,
  });
  const firstLineItem = lineItems.data[0];
  const lineItemPrice = firstLineItem?.price;

  if (!lineItemPrice) {
    throw new Error("Checkout session is missing a price.");
  }

  return typeof lineItemPrice === "string" ? lineItemPrice : lineItemPrice.id;
};

export const manageCheckoutSessionCompleted = async (
  session: Stripe.Checkout.Session,
) => {
  const customerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;

  if (!customerId) {
    throw new Error("Checkout session is missing a Stripe customer.");
  }

  const customerData =
    await BillingRepository.findCustomerByStripeId(customerId);

  if (!customerData) {
    throw new Error(
      "Could not find a customer record for the Stripe customer.",
    );
  }

  if (session.mode === "subscription") {
    const subscriptionId =
      typeof session.subscription === "string"
        ? session.subscription
        : session.subscription?.id;

    if (!subscriptionId) {
      throw new Error("Checkout session is missing a subscription.");
    }

    await manageSubscriptionStatusChange(subscriptionId, customerId, true);
    return;
  }

  if (session.mode !== "payment") {
    return;
  }

  const priceId = await resolveCheckoutPriceId(session);

  await BillingRepository.markCustomerPurchaseByStripeId(customerId, {
    priceId,
    purchasedAt: new Date(),
  });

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
    await copyBillingDetailsToCustomer(customerData.userId, paymentMethod);
  }
};
