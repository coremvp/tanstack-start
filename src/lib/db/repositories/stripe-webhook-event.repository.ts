import '@tanstack/react-start/server-only';

import { and, eq, lte, sql } from 'drizzle-orm';

import { getDb } from '../database';
import {
  stripeWebhookEvents,
  type NewStripeWebhookEvent,
  type StripeWebhookEvent,
} from '../models';

export const STRIPE_WEBHOOK_EVENT_PROCESSING_TIMEOUT_SECONDS = 10 * 60;

export const STRIPE_WEBHOOK_EVENT_STATUS = {
  completed: 'completed',
  failed: 'failed',
  processing: 'processing',
} as const;

export const StripeWebhookEventRepository = {
  async findByEventId(eventId: string): Promise<StripeWebhookEvent | null> {
    const db = getDb();

    const [record] = await db
      .select()
      .from(stripeWebhookEvents)
      .where(eq(stripeWebhookEvents.eventId, eventId))
      .limit(1);

    return record ?? null;
  },

  async insertProcessing(
    event: Pick<NewStripeWebhookEvent, 'eventId' | 'eventType'>,
  ): Promise<StripeWebhookEvent | null> {
    const db = getDb();

    const [record] = await db
      .insert(stripeWebhookEvents)
      .values({
        eventId: event.eventId,
        eventType: event.eventType,
        status: STRIPE_WEBHOOK_EVENT_STATUS.processing,
      })
      .onConflictDoNothing()
      .returning();

    return record ?? null;
  },

  async reclaimFailed(eventId: string): Promise<StripeWebhookEvent | null> {
    const db = getDb();

    const [record] = await db
      .update(stripeWebhookEvents)
      .set({
        attemptCount: sql`${stripeWebhookEvents.attemptCount} + 1`,
        lastError: null,
        status: STRIPE_WEBHOOK_EVENT_STATUS.processing,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(stripeWebhookEvents.eventId, eventId),
          eq(stripeWebhookEvents.status, STRIPE_WEBHOOK_EVENT_STATUS.failed),
        ),
      )
      .returning();

    return record ?? null;
  },

  async reclaimStaleProcessing(
    eventId: string,
    staleBefore: Date,
  ): Promise<StripeWebhookEvent | null> {
    const db = getDb();

    const [record] = await db
      .update(stripeWebhookEvents)
      .set({
        attemptCount: sql`${stripeWebhookEvents.attemptCount} + 1`,
        lastError: null,
        status: STRIPE_WEBHOOK_EVENT_STATUS.processing,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(stripeWebhookEvents.eventId, eventId),
          eq(
            stripeWebhookEvents.status,
            STRIPE_WEBHOOK_EVENT_STATUS.processing,
          ),
          lte(stripeWebhookEvents.updatedAt, staleBefore),
        ),
      )
      .returning();

    return record ?? null;
  },

  async markCompleted(eventId: string): Promise<void> {
    const db = getDb();

    await db
      .update(stripeWebhookEvents)
      .set({
        lastError: null,
        status: STRIPE_WEBHOOK_EVENT_STATUS.completed,
        updatedAt: new Date(),
      })
      .where(eq(stripeWebhookEvents.eventId, eventId));
  },

  async markFailed(eventId: string, error: unknown): Promise<void> {
    const db = getDb();
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : JSON.stringify(error);

    await db
      .update(stripeWebhookEvents)
      .set({
        lastError: message.slice(0, 1000),
        status: STRIPE_WEBHOOK_EVENT_STATUS.failed,
        updatedAt: new Date(),
      })
      .where(eq(stripeWebhookEvents.eventId, eventId));
  },
};
