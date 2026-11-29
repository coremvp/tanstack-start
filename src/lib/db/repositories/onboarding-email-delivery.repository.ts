import "@tanstack/react-start/server-only";

import { and, eq, inArray, isNull, lte, or } from "drizzle-orm";

import { getDb } from "../database";
import {
  onboardingEmailDeliveries,
  type NewOnboardingEmailDelivery,
  type OnboardingEmailDelivery,
} from "../models";

export const ONBOARDING_EMAIL_DELIVERY_STATUS = {
  failed: "failed",
  pending: "pending",
  sending: "sending",
  sent: "sent",
} as const;

export const ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_SECONDS = 10 * 60;

const boundError = (error: unknown) => {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : JSON.stringify(error);

  return message.slice(0, 1000);
};

export const OnboardingEmailDeliveryRepository = {
  async findByCheckoutSessionId(
    checkoutSessionId: string,
  ): Promise<OnboardingEmailDelivery | null> {
    const db = getDb();

    const [record] = await db
      .select()
      .from(onboardingEmailDeliveries)
      .where(eq(onboardingEmailDeliveries.checkoutSessionId, checkoutSessionId))
      .limit(1);

    return record ?? null;
  },

  async findOrCreatePending(
    delivery: Pick<
      NewOnboardingEmailDelivery,
      "checkoutSessionId" | "deliveryMode" | "email" | "idempotencyKey"
    > &
      Partial<Pick<NewOnboardingEmailDelivery, "e2eRunId">>,
  ): Promise<OnboardingEmailDelivery> {
    const db = getDb();

    const [inserted] = await db
      .insert(onboardingEmailDeliveries)
      .values({
        checkoutSessionId: delivery.checkoutSessionId,
        deliveryMode: delivery.deliveryMode,
        e2eRunId: delivery.e2eRunId ?? null,
        email: delivery.email,
        idempotencyKey: delivery.idempotencyKey,
        status: ONBOARDING_EMAIL_DELIVERY_STATUS.pending,
      })
      .onConflictDoNothing()
      .returning();

    if (inserted) return inserted;

    const existing = await this.findByCheckoutSessionId(
      delivery.checkoutSessionId,
    );

    if (!existing) {
      throw new Error("Onboarding email delivery row could not be claimed.");
    }

    return existing;
  },

  async storePasswordSetupLinkIfMissing(
    checkoutSessionId: string,
    passwordSetupLink: string,
  ): Promise<OnboardingEmailDelivery> {
    const db = getDb();

    const [updated] = await db
      .update(onboardingEmailDeliveries)
      .set({
        passwordSetupLink,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(onboardingEmailDeliveries.checkoutSessionId, checkoutSessionId),
          isNull(onboardingEmailDeliveries.passwordSetupLink),
        ),
      )
      .returning();

    if (updated) return updated;

    const existing = await this.findByCheckoutSessionId(checkoutSessionId);

    if (!existing?.passwordSetupLink) {
      throw new Error("Onboarding email setup link could not be stored.");
    }

    return existing;
  },

  async claimForSending(
    checkoutSessionId: string,
    now = new Date(),
  ): Promise<OnboardingEmailDelivery | null> {
    const db = getDb();
    const staleSendingBefore = new Date(
      now.getTime() - ONBOARDING_EMAIL_DELIVERY_SENDING_TIMEOUT_SECONDS * 1000,
    );

    const [record] = await db
      .update(onboardingEmailDeliveries)
      .set({
        lastError: null,
        status: ONBOARDING_EMAIL_DELIVERY_STATUS.sending,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(onboardingEmailDeliveries.checkoutSessionId, checkoutSessionId),
          or(
            inArray(onboardingEmailDeliveries.status, [
              ONBOARDING_EMAIL_DELIVERY_STATUS.pending,
              ONBOARDING_EMAIL_DELIVERY_STATUS.failed,
            ]),
            and(
              eq(
                onboardingEmailDeliveries.status,
                ONBOARDING_EMAIL_DELIVERY_STATUS.sending,
              ),
              lte(onboardingEmailDeliveries.updatedAt, staleSendingBefore),
            ),
          ),
        ),
      )
      .returning();

    return record ?? null;
  },

  async markSent(params: {
    checkoutSessionId: string;
    providerMessageId?: string | null;
    claimUpdatedAt?: Date;
  }): Promise<OnboardingEmailDelivery> {
    const db = getDb();
    const sentAt = new Date();

    const [record] = await db
      .update(onboardingEmailDeliveries)
      .set({
        lastError: null,
        providerMessageId: params.providerMessageId ?? null,
        sentAt,
        status: ONBOARDING_EMAIL_DELIVERY_STATUS.sent,
        updatedAt: sentAt,
      })
      .where(
        and(
          eq(
            onboardingEmailDeliveries.checkoutSessionId,
            params.checkoutSessionId,
          ),
          params.claimUpdatedAt
            ? and(
                eq(onboardingEmailDeliveries.status, "sending"),
                eq(onboardingEmailDeliveries.updatedAt, params.claimUpdatedAt),
              )
            : inArray(onboardingEmailDeliveries.status, ["sending", "sent"]),
        ),
      )
      .returning();

    if (!record) {
      throw new Error("Onboarding email delivery could not be marked sent.");
    }

    return record;
  },

  async markFailed(
    checkoutSessionId: string,
    error: unknown,
    claimUpdatedAt?: Date,
  ): Promise<OnboardingEmailDelivery> {
    const db = getDb();

    const [record] = await db
      .update(onboardingEmailDeliveries)
      .set({
        lastError: boundError(error),
        status: ONBOARDING_EMAIL_DELIVERY_STATUS.failed,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(onboardingEmailDeliveries.checkoutSessionId, checkoutSessionId),
          ...(claimUpdatedAt
            ? [
                eq(onboardingEmailDeliveries.status, "sending"),
                eq(onboardingEmailDeliveries.updatedAt, claimUpdatedAt),
              ]
            : []),
        ),
      )
      .returning();

    if (!record) {
      throw new Error("Onboarding email delivery could not be marked failed.");
    }

    return record;
  },

  idempotencyKey(checkoutSessionId: string) {
    return `onboarding-email/${checkoutSessionId}`;
  },
};
