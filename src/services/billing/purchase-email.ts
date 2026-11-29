import "@tanstack/react-start/server-only";

import { OnboardingEmailDeliveryRepository as deliveries } from "@/lib/db/repositories/onboarding-email-delivery.repository";
import {
  emailService,
  resolveEmailDeliveryMode,
  type EmailDeliveryMode,
} from "@/services/email";
import { generatePasswordSetupLink } from "./onboarding";

const IDEMPOTENCY_WINDOW_MS = 24 * 60 * 60 * 1000;

export async function sendPurchaseConfirmation(input: {
  checkoutSessionId: string;
  email: string;
  guest: boolean;
  kind: "lifetime" | "subscription";
  e2eRunId?: string;
}) {
  const mode = resolveEmailDeliveryMode();
  // The capture endpoint owns guest setup links, not an archive of signed-in mail.
  if (!input.guest && mode !== "real") return { status: "suppressed" as const };
  const delivery = await deliveries.findOrCreatePending({
    checkoutSessionId: input.checkoutSessionId,
    email: input.email,
    deliveryMode: mode,
    idempotencyKey: deliveries.idempotencyKey(input.checkoutSessionId),
    e2eRunId: input.e2eRunId,
  });
  if (delivery.email !== input.email)
    throw new Error("Purchase email recipient binding conflict.");
  if (delivery.status === "sent") return { status: "sent" as const };
  let passwordSetupLink = delivery.passwordSetupLink;
  const withinWindow =
    Date.now() - delivery.createdAt.getTime() < IDEMPOTENCY_WINDOW_MS;
  if (input.guest && !passwordSetupLink && withinWindow) {
    const updated = await deliveries.storePasswordSetupLinkIfMissing(
      input.checkoutSessionId,
      await generatePasswordSetupLink(delivery.email),
    );
    passwordSetupLink = updated.passwordSetupLink;
  }
  const claim = await deliveries.claimForSending(input.checkoutSessionId);
  if (!claim) {
    const current = await deliveries.findByCheckoutSessionId(
      input.checkoutSessionId,
    );
    if (current?.status === "sent") return { status: "sent" as const };
    throw new Error(
      "Purchase email delivery is already sending or cannot be claimed.",
    );
  }
  try {
    // Conservative row age bounds ambiguous side effects, including a lost API response.
    // Expiry is checked only after an atomic claim; stale observers cannot fail another sender.
    if (
      claim.deliveryMode === "real" &&
      Date.now() - claim.createdAt.getTime() >= IDEMPOTENCY_WINDOW_MS
    )
      throw new Error(
        "Purchase email requires support review: idempotency window expired; no resend attempted.",
      );
    if (input.guest && !passwordSetupLink)
      throw new Error("Purchase setup link is missing.");
    const result = await emailService.sendPurchaseConfirmationEmail({
      checkoutSessionId: input.checkoutSessionId,
      to: claim.email,
      kind: input.kind,
      passwordSetupLink: passwordSetupLink ?? undefined,
      e2eRunId: claim.e2eRunId ?? undefined,
      idempotencyKey: claim.idempotencyKey,
      deliveryMode: claim.deliveryMode as EmailDeliveryMode,
    });
    if (!result.success || !result.messageId)
      throw new Error(
        result.error ?? "Purchase email response did not confirm acceptance.",
      );
    await deliveries.markSent({
      checkoutSessionId: input.checkoutSessionId,
      providerMessageId: result.messageId,
      claimUpdatedAt: claim.updatedAt,
    });
    return { status: "sent" as const };
  } catch (error) {
    await deliveries.markFailed(
      input.checkoutSessionId,
      error,
      claim.updatedAt,
    );
    throw error;
  }
}
