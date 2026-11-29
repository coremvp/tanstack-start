/// <reference types="bun-types/test" />
import { afterAll, expect, mock, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { localDatabase } from "../utils/local-fixtures";
mock.module("@tanstack/react-start/server-only", () => ({}));
const { OnboardingEmailDeliveryRepository: deliveries } = await import(
  "../../src/lib/db/repositories/onboarding-email-delivery.repository"
);
const key = `purchase-email-${randomUUID()}`;
const sql = localDatabase();
afterAll(async () => {
  await sql`delete from onboarding_email_deliveries where checkout_session_id=${key}`;
  await sql.end();
  await globalThis.__coremvpSql?.end();
});
test("real repository fences stale send completion/failure and keeps sent identity immutable", async () => {
  const pending = await deliveries.findOrCreatePending({
    checkoutSessionId: key,
    email: "fixture@example.test",
    deliveryMode: "real",
    idempotencyKey: deliveries.idempotencyKey(key),
  });
  const competing = await Promise.all([
    deliveries.claimForSending(key),
    deliveries.claimForSending(key),
  ]);
  expect(competing.filter(Boolean)).toHaveLength(1);
  const first = competing.find(Boolean)!;
  const recovered = await deliveries.claimForSending(
    key,
    new Date(first.updatedAt.getTime() + 11 * 60 * 1000),
  );
  expect(recovered).not.toBeNull();
  await expect(
    deliveries.markFailed(key, "stale sender", first.updatedAt),
  ).rejects.toThrow();
  await expect(
    deliveries.markSent({
      checkoutSessionId: key,
      providerMessageId: "stale",
      claimUpdatedAt: first.updatedAt,
    }),
  ).rejects.toThrow();
  const sent = await deliveries.markSent({
    checkoutSessionId: key,
    providerMessageId: "accepted",
    claimUpdatedAt: recovered!.updatedAt,
  });
  await expect(
    deliveries.markFailed(key, "late failure", recovered!.updatedAt),
  ).rejects.toThrow();
  expect(await deliveries.claimForSending(key)).toBeNull();
  const retained = await deliveries.findOrCreatePending({
    checkoutSessionId: key,
    email: "different@example.test",
    deliveryMode: "mock",
    idempotencyKey: "replacement",
  });
  expect(retained.status).toBe("sent");
  expect(retained.email).toBe(pending.email);
  expect(retained.deliveryMode).toBe("real");
  expect(retained.idempotencyKey).toBe(pending.idempotencyKey);
  expect(retained.providerMessageId).toBe(sent.providerMessageId);
});
