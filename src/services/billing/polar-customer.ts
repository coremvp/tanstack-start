import "@tanstack/react-start/server-only";

import { getPolarEnvironment } from "@/config/payments";
import { PolarRepository } from "@/lib/db/repositories/polar.repository";
import { PolarSubscriptionRepository } from "@/lib/db/repositories/polar-subscription.repository";
import { getPolar } from "@/lib/polar/client";
import { PolarEvidenceError } from "./polar-evidence";

export async function findOwnedPolarCustomer(
  userId: string,
  organizationId: string,
) {
  const environment = getPolarEnvironment();
  const [subscriptions, purchases] = await Promise.all([
    PolarSubscriptionRepository.listByUserId(userId, environment),
    PolarRepository.listPurchases(userId, environment),
  ]);
  const ownedHere = (row: {
    organizationId: string;
    customerId: string | null;
  }) => row.organizationId === organizationId && row.customerId;
  const subscription = subscriptions.find(ownedHere);
  const purchase = purchases.find(ownedHere);
  const customerId = subscription?.customerId ?? purchase?.customerId;
  if (!customerId) return null;
  // The durable application relationship selects the provider readback. An
  // email match never authorizes binding a provider customer to another user.
  const customer = subscription
    ? (await getPolar().subscriptions.get(subscription.id)).customer
    : purchase?.orderId
      ? (await getPolar().orders.get(purchase.orderId)).customer
      : null;
  if (
    !customer ||
    customer.id !== customerId ||
    customer.organization_id !== organizationId ||
    (customer.external_id != null && customer.external_id !== userId)
  )
    throw new PolarEvidenceError();
  return customerId;
}
