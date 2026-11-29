import "@tanstack/react-start/server-only";

import { BillingRepository } from "@/lib/db/repositories/billing.repository";
import { PolarRepository } from "@/lib/db/repositories/polar.repository";
import { PolarSubscriptionRepository } from "@/lib/db/repositories/polar-subscription.repository";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPolar } from "@/lib/polar/client";
import { getPolarEnvironment } from "@/config/payments";
import { stripe } from "@/utils/stripe/config";
import { getURL } from "@/utils/helpers";

export async function createOwnedBillingPortal(target = "stripe:customer") {
  try {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (error || !user || user.is_anonymous)
      throw new Error("Billing target unavailable.");
    const [provider, kind, id] = target.split(":");
    const returnUrl = getURL("/dashboard/billing");
    let url: string;
    if (provider === "stripe") {
      let customerId: string | undefined;
      if (kind === "subscription" && id) {
        const rows = await BillingRepository.listSubscriptionsByUserId(user.id);
        if (!rows.some((row) => row.id === id))
          throw new Error("Billing target unavailable.");
        // The retained subscription may belong to an older customer than the
        // user's latest snapshot. Its provider readback owns this portal target.
        const subscription = await stripe.subscriptions.retrieve(id);
        customerId =
          typeof subscription.customer === "string"
            ? subscription.customer
            : subscription.customer.id;
      } else if (kind === "customer" && !id)
        customerId =
          (await BillingRepository.findCustomerByUserId(user.id))
            ?.stripeCustomerId ?? undefined;
      if (!customerId) throw new Error("Billing target unavailable.");
      url = (
        await stripe.billingPortal.sessions.create({
          customer: customerId,
          return_url: returnUrl,
        })
      ).url;
    } else if (provider === "polar" && id) {
      let customerId: string | null = null;
      if (kind === "subscription") {
        const row = await PolarSubscriptionRepository.findById(
          id,
          getPolarEnvironment(),
        );
        if (row?.userId === user.id) customerId = row.customerId;
      } else if (kind === "lifetime") {
        const row = await PolarRepository.findCheckout(id);
        if (
          row?.userId === user.id &&
          row.environment === getPolarEnvironment() &&
          row.purpose === "lifetime" &&
          row.purchasedAt
        )
          customerId = row.customerId;
      }
      if (!customerId) throw new Error("Billing target unavailable.");
      url = (
        await getPolar().customerSessions.create({
          customer_id: customerId,
          return_url: returnUrl,
        })
      ).customer_portal_url;
    } else throw new Error("Billing target unavailable.");
    const parsed = new URL(url);
    const expectedHost =
      provider === "stripe"
        ? "billing.stripe.com"
        : getPolarEnvironment() === "sandbox"
          ? "sandbox.polar.sh"
          : "polar.sh";
    if (parsed.protocol !== "https:" || parsed.hostname !== expectedHost)
      throw new Error("Billing target unavailable.");
    return { url: parsed.toString() };
  } catch {
    return { error: "billing_portal_unavailable" };
  }
}
