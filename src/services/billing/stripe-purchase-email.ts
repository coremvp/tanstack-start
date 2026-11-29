import "@tanstack/react-start/server-only";
import type Stripe from "stripe";
import { getApprovedCheckoutMode } from "@/config/stripe-catalog";
import { BillingRepository } from "@/lib/db/repositories/billing.repository";
import { stripe } from "@/utils/stripe/config";
import { manageSubscriptionStatusChange } from "./service";
import { sendPurchaseConfirmation } from "./purchase-email";

const objectId = (value: string | { id: string } | null | undefined) =>
  typeof value === "string" ? value : value?.id;
export const hasPurchaseEmailContract = (session: Stripe.Checkout.Session) =>
  ["immediate-v1", "trial-v1"].includes(
    session.metadata?.purchaseEmailContract ?? "",
  );

function recurringLine(invoice: Stripe.Invoice) {
  if (invoice.lines.has_more || invoice.lines.data.length !== 1) return null;
  const line = invoice.lines.data[0];
  return line.parent?.type === "subscription_item_details" &&
    line.parent.subscription_item_details?.proration === false &&
    line.parent.subscription_item_details.subscription ===
      subscriptionId(invoice) &&
    line.period.start < line.period.end &&
    line.pricing?.price_details?.price
    ? line
    : null;
}
function subscriptionId(invoice: Stripe.Invoice) {
  return objectId(invoice.parent?.subscription_details?.subscription);
}

// Read the full (capped) history only when earlier payments don't already settle it.
export function classifyStripeInitialInvoice(
  candidate: Stripe.Invoice,
  session: Stripe.Checkout.Session,
  history: Stripe.ApiList<Stripe.Invoice>,
): "initial" | "renewal" | "unknown" | "trial" {
  const originalInvoice = objectId(session.invoice);
  const isTrial = session.metadata?.purchaseEmailContract === "trial-v1";
  if (isTrial && candidate.id === originalInvoice) return "trial";
  const sameSubscription = subscriptionId(candidate);
  const funding = history.data.filter(
    (invoice) =>
      invoice.status === "paid" &&
      subscriptionId(invoice) === sameSubscription &&
      objectId(invoice.customer) === objectId(candidate.customer) &&
      ["subscription_create", "subscription_cycle"].includes(
        invoice.billing_reason ?? "",
      ) &&
      !(isTrial && invoice.id === originalInvoice) &&
      recurringLine(invoice),
  );
  if (
    funding.some(
      (invoice) =>
        invoice.id !== candidate.id && invoice.created <= candidate.created,
    )
  )
    return "renewal";
  if (
    history.has_more ||
    !funding.some((invoice) => invoice.id === candidate.id) ||
    history.data.some(
      (invoice) =>
        invoice.id !== candidate.id &&
        !(isTrial && invoice.id === originalInvoice),
    )
  )
    return "unknown";
  return "initial";
}

export async function confirmStripeSubscriptionPurchase(invoiceId: string) {
  const invoice = await stripe.invoices.retrieve(invoiceId);
  const id = subscriptionId(invoice);
  if (
    !id ||
    invoice.status !== "paid" ||
    !["subscription_create", "subscription_cycle"].includes(
      invoice.billing_reason ?? "",
    )
  )
    return;
  const customerId = objectId(invoice.customer);
  if (!customerId) return;
  const customer = await BillingRepository.findCustomerByStripeId(customerId);
  if (!customer) return; // Account-wide invoices can belong to a different application.
  const sessions = await stripe.checkout.sessions.list({
    subscription: id,
    limit: 2,
  });
  const marked = sessions.data.filter(hasPurchaseEmailContract);
  if (!marked.length && !sessions.has_more) return; // Non-Checkout and legacy subscriptions are outside this contract.
  if (sessions.has_more || sessions.data.length !== 1)
    throw new Error("Purchase email original checkout binding is ambiguous.");
  const session = sessions.data[0];
  if (!hasPurchaseEmailContract(session)) return;
  if (
    session.mode !== "subscription" ||
    session.status !== "complete" ||
    objectId(session.subscription) !== id ||
    objectId(session.customer) !== customerId ||
    (session.client_reference_id &&
      session.client_reference_id !== customer.userId)
  )
    throw new Error("Purchase email customer/checkout binding did not match.");
  if (
    session.metadata?.purchaseEmailContract === "trial-v1" &&
    objectId(session.invoice) === invoice.id
  )
    return;
  const created = { gte: session.created, lte: invoice.created };
  const history = await stripe.invoices.list({
    subscription: id,
    status: "paid",
    ...(invoice.test_clock ? {} : { created }),
    limit: 3,
  });
  // Test Clock created filters can omit invoices inside their public timestamp window.
  // Keep page completeness while applying that same window locally.
  const scopedHistory = invoice.test_clock
    ? {
        ...history,
        data: history.data.filter(
          (item) => item.created >= created.gte && item.created <= created.lte,
        ),
      }
    : history;
  const initiality = classifyStripeInitialInvoice(
    invoice,
    session,
    scopedHistory,
  );
  if (initiality === "renewal" || initiality === "trial") return;
  if (initiality !== "initial")
    throw new Error("Purchase email initial funding is unresolved.");
  const priceId = session.metadata?.priceId;
  if (!priceId || getApprovedCheckoutMode(priceId) !== "subscription")
    throw new Error("Purchase email initial offer is not configured.");
  const line = recurringLine(invoice);
  const price = await BillingRepository.findPriceById(priceId);
  if (
    !line ||
    line.pricing?.price_details?.price !== priceId ||
    !price ||
    invoice.currency !== price.currency
  )
    throw new Error("Purchase email funding line did not match.");
  const stored = await manageSubscriptionStatusChange(id, customerId);
  if (
    !stored ||
    stored.userId !== customer.userId ||
    stored.priceId !== priceId ||
    stored.status !== "active"
  )
    throw new Error("Purchase email requires confirmed subscription access.");
  const email = session.customer_details?.email ?? session.customer_email;
  if (!email) throw new Error("Purchase email buyer address is missing.");
  await sendPurchaseConfirmation({
    checkoutSessionId: session.id,
    email,
    guest: !session.client_reference_id,
    kind: "subscription",
    e2eRunId: session.metadata?.e2eRunId,
  });
}
