import "@tanstack/react-start/server-only";

import { and, eq, isNotNull, isNull, lte, or, sql } from "drizzle-orm";
import { randomUUID } from "node:crypto";

import { getPolarEnvironment } from "@/config/payments";

import { getDb } from "../database";
import {
  polarCheckouts,
  polarWebhookEvents,
  type NewPolarCheckout,
} from "../models";

export const POLAR_CLAIM_TIMEOUT_MS = 60_000;

export const PolarRepository = {
  async listPurchases(
    userId: string,
    environment: "sandbox" | "production" = getPolarEnvironment(),
  ) {
    return getDb()
      .select()
      .from(polarCheckouts)
      .where(
        and(
          eq(polarCheckouts.userId, userId),
          eq(polarCheckouts.environment, environment),
          eq(polarCheckouts.purpose, "lifetime"),
          isNotNull(polarCheckouts.purchasedAt),
          isNotNull(polarCheckouts.customerId),
        ),
      );
  },
  async createCheckout(checkout: NewPolarCheckout) {
    await getDb().insert(polarCheckouts).values(checkout);
  },

  async findCheckout(checkoutId: string) {
    return (
      (
        await getDb()
          .select()
          .from(polarCheckouts)
          .where(eq(polarCheckouts.checkoutId, checkoutId))
          .limit(1)
      )[0] ?? null
    );
  },

  async findPurchase(
    userId: string,
    environment: "sandbox" | "production" = getPolarEnvironment(),
  ) {
    return (
      (
        await getDb()
          .select()
          .from(polarCheckouts)
          .where(
            and(
              eq(polarCheckouts.userId, userId),
              eq(polarCheckouts.environment, environment),
              eq(polarCheckouts.purpose, "lifetime"),
              isNotNull(polarCheckouts.orderId),
              isNotNull(polarCheckouts.purchasedAt),
            ),
          )
          .limit(1)
      )[0] ?? null
    );
  },

  async recordPurchase(input: {
    checkoutId: string;
    orderId: string;
    customerId: string;
    userId: string;
    email: string;
    purchasedAt: Date;
  }) {
    const [row] = await getDb()
      .update(polarCheckouts)
      .set({
        orderId: input.orderId,
        customerId: input.customerId,
        userId: input.userId,
        email: input.email,
        purchasedAt: sql`coalesce(${polarCheckouts.purchasedAt}, ${sql.param(input.purchasedAt, polarCheckouts.purchasedAt)})`,
      })
      .where(
        and(
          eq(polarCheckouts.checkoutId, input.checkoutId),
          eq(polarCheckouts.purpose, "lifetime"),
          or(
            isNull(polarCheckouts.orderId),
            eq(polarCheckouts.orderId, input.orderId),
          ),
          or(
            isNull(polarCheckouts.userId),
            eq(polarCheckouts.userId, input.userId),
          ),
          or(
            isNull(polarCheckouts.customerId),
            eq(polarCheckouts.customerId, input.customerId),
          ),
        ),
      )
      .returning();
    if (!row) throw new Error("Polar purchase binding conflict.");
    return row;
  },

  async claimEvent(eventId: string, eventType: string, now = new Date()) {
    const db = getDb();
    const claimToken = randomUUID();
    const [inserted] = await db
      .insert(polarWebhookEvents)
      .values({
        eventId,
        eventType,
        claimToken,
        status: "processing",
        updatedAt: now,
      })
      .onConflictDoNothing()
      .returning();
    if (inserted) return { status: "claimed", claimToken } as const;

    const [reclaimed] = await db
      .update(polarWebhookEvents)
      .set({
        claimToken,
        status: "processing",
        lastError: null,
        updatedAt: now,
        attemptCount: sql`${polarWebhookEvents.attemptCount} + 1`,
      })
      .where(
        and(
          eq(polarWebhookEvents.eventId, eventId),
          or(
            eq(polarWebhookEvents.status, "failed"),
            and(
              eq(polarWebhookEvents.status, "processing"),
              lte(
                polarWebhookEvents.updatedAt,
                new Date(now.getTime() - POLAR_CLAIM_TIMEOUT_MS),
              ),
            ),
          ),
        ),
      )
      .returning();
    if (reclaimed) return { status: "claimed", claimToken } as const;
    const [existing] = await db
      .select()
      .from(polarWebhookEvents)
      .where(eq(polarWebhookEvents.eventId, eventId))
      .limit(1);
    if (!existing) throw new Error("Polar event claim missing.");
    return {
      status: existing.status === "completed" ? "completed" : "processing",
    } as const;
  },

  async finishEvent(
    eventId: string,
    claimToken: string,
    failed = false,
    failureCode = "processing_failed",
  ) {
    const [row] = await getDb()
      .update(polarWebhookEvents)
      .set({
        status: failed ? "failed" : "completed",
        lastError: failed ? failureCode : null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(polarWebhookEvents.eventId, eventId),
          eq(polarWebhookEvents.claimToken, claimToken),
          eq(polarWebhookEvents.status, "processing"),
        ),
      )
      .returning();
    if (!row) throw new Error("Polar event claim no longer owned.");
  },
};
