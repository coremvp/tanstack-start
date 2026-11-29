import "@tanstack/react-start/server-only";

import { and, asc, eq, isNull, or } from "drizzle-orm";

import { getPolarEnvironment } from "@/config/payments";

import { getDb } from "../database";
import {
  polarCheckouts,
  polarSubscriptions,
  type NewPolarSubscription,
} from "../models";
import {
  decidePolarFunding,
  type PolarFundingCandidate,
} from "@/services/billing/polar-subscription-policy";

export type PolarSubscriptionState = Omit<
  NewPolarSubscription,
  | "fundedFrom"
  | "fundedThrough"
  | "fundingOrderId"
  | "fundingItemId"
  | "fundingOrderCreatedAt"
  | "fundingOffer"
  | "reconciliationRequired"
>;

export const PolarSubscriptionRepository = {
  async findById(id: string, environment: "sandbox" | "production") {
    return (
      (
        await getDb()
          .select()
          .from(polarSubscriptions)
          .where(
            and(
              eq(polarSubscriptions.id, id),
              eq(polarSubscriptions.environment, environment),
            ),
          )
          .limit(1)
      )[0] ?? null
    );
  },

  async listByUserId(
    userId: string,
    environment: "sandbox" | "production" = getPolarEnvironment(),
  ) {
    return getDb()
      .select()
      .from(polarSubscriptions)
      .where(
        and(
          eq(polarSubscriptions.userId, userId),
          eq(polarSubscriptions.environment, environment),
        ),
      )
      .orderBy(asc(polarSubscriptions.createdAt), asc(polarSubscriptions.id));
  },

  async reconcile(
    input: PolarSubscriptionState,
    funding?: PolarFundingCandidate | PolarFundingCandidate[],
    now = new Date(),
    reconciliationRequired = false,
  ) {
    return getDb().transaction(async (tx) => {
      await tx.insert(polarSubscriptions).values(input).onConflictDoNothing();
      const [current] = await tx
        .select()
        .from(polarSubscriptions)
        .where(
          and(
            eq(polarSubscriptions.id, input.id),
            eq(polarSubscriptions.environment, input.environment),
          ),
        )
        .for("update");
      if (
        !current ||
        current.userId !== input.userId ||
        current.customerId !== input.customerId ||
        current.organizationId !== input.organizationId ||
        current.checkoutId !== input.checkoutId
      )
        throw new Error("Polar subscription binding conflict.");
      const [checkout] = await tx
        .update(polarCheckouts)
        .set({ subscriptionId: input.id, customerId: input.customerId })
        .where(
          and(
            eq(polarCheckouts.checkoutId, input.checkoutId),
            eq(polarCheckouts.purpose, "subscription"),
            eq(polarCheckouts.userId, input.userId),
            eq(polarCheckouts.environment, input.environment),
            eq(polarCheckouts.organizationId, input.organizationId),
            or(
              isNull(polarCheckouts.subscriptionId),
              eq(polarCheckouts.subscriptionId, input.id),
            ),
            or(
              isNull(polarCheckouts.customerId),
              eq(polarCheckouts.customerId, input.customerId),
            ),
          ),
        )
        .returning();
      if (
        !checkout ||
        (checkout.subscriptionId && checkout.subscriptionId !== input.id)
      )
        throw new Error("Polar checkout subscription conflict.");
      const revision = input.providerModifiedAt.getTime();
      const priorRevision = current.providerModifiedAt.getTime();
      const eligibleStatus = (status: string) =>
        status === "active" || status === "trialing";
      const lifecycleAllowed =
        revision >= priorRevision &&
        !(
          revision === priorRevision &&
          !eligibleStatus(current.status) &&
          eligibleStatus(input.status)
        );

      const { id: _id, createdAt: _createdAt, ...lifecycle } = input;
      const sameTrial =
        input.trialStart?.getTime() === current.trialStart?.getTime() &&
        input.trialEnd?.getTime() === current.trialEnd?.getTime();
      const update = lifecycleAllowed
        ? {
            ...lifecycle,
            trialVerified: Boolean(
              input.trialVerified || (sameTrial && current.trialVerified),
            ),
            updatedAt: now,
          }
        : { updatedAt: now };
      let fundingUpdate: Partial<NewPolarSubscription> = reconciliationRequired
        ? { reconciliationRequired: true }
        : {};
      const candidates = [
        ...new Map(
          (Array.isArray(funding) ? funding : funding ? [funding] : []).map(
            (candidate) => [
              `${candidate.orderId}:${candidate.itemId}`,
              candidate,
            ],
          ),
        ).values(),
      ].sort((a, b) => a.from.getTime() - b.from.getTime());
      if (candidates.length > 12)
        throw new Error("Polar funding evidence exceeds reconciliation bound.");
      let cursor = {
        fundedFrom: current.fundedFrom,
        fundedThrough: current.fundedThrough,
        fundingOrderId: current.fundingOrderId,
        fundingItemId: current.fundingItemId,
      };
      for (const [index, candidate] of candidates.entries()) {
        const ambiguous =
          candidates[index + 1]?.from.getTime() === candidate.from.getTime();
        const conflictingOffer =
          !lifecycleAllowed &&
          (candidate.offer.productId !== current.productId ||
            candidate.offer.priceId !== current.priceId);
        const decision =
          ambiguous || conflictingOffer
            ? "quarantine"
            : decidePolarFunding(cursor, candidate, now);
        if (decision === "replace") {
          cursor = {
            fundedFrom: candidate.from,
            fundedThrough: candidate.through,
            fundingOrderId: candidate.orderId,
            fundingItemId: candidate.itemId,
          };
          fundingUpdate = {
            fundedFrom: candidate.from,
            fundedThrough: candidate.through,
            fundingOrderId: candidate.orderId,
            fundingItemId: candidate.itemId,
            fundingOrderCreatedAt: candidate.orderCreatedAt,
            fundingOffer: candidate.offer,
            reconciliationRequired: false,
          };
        } else if (decision === "quarantine") {
          fundingUpdate = { ...fundingUpdate, reconciliationRequired: true };
          break;
        }
      }
      const [row] = await tx
        .update(polarSubscriptions)
        .set({ ...update, ...fundingUpdate })
        .where(
          and(
            eq(polarSubscriptions.id, input.id),
            eq(polarSubscriptions.environment, input.environment),
          ),
        )
        .returning();
      if (!row) throw new Error("Polar subscription update failed.");
      return row;
    });
  },
};
