import '@tanstack/react-start/server-only';

import { and, desc, eq, gt, lt } from 'drizzle-orm';

import { getDb } from '../database';
import {
  testEmailCaptures,
  type NewTestEmailCapture,
  type TestEmailCapture,
} from '../models';

export const TEST_EMAIL_CAPTURE_TTL_SECONDS = 15 * 60;

const captureExpiry = () =>
  new Date(Date.now() + TEST_EMAIL_CAPTURE_TTL_SECONDS * 1000);

export const TestEmailCaptureRepository = {
  async deleteExpired(now = new Date()): Promise<void> {
    const db = getDb();

    await db
      .delete(testEmailCaptures)
      .where(lt(testEmailCaptures.expiresAt, now));
  },

  async store(
    capture: Omit<NewTestEmailCapture, 'expiresAt'>,
  ): Promise<TestEmailCapture> {
    const db = getDb();

    await this.deleteExpired();

    const [record] = await db
      .insert(testEmailCaptures)
      .values({
        ...capture,
        deliveryMode: 'test_capture',
        expiresAt: captureExpiry(),
      })
      .onConflictDoUpdate({
        target: testEmailCaptures.checkoutSessionId,
        set: {
          email: capture.email,
          runId: capture.runId,
          deliveryMode: 'test_capture',
          subject: capture.subject,
          html: capture.html,
          text: capture.text,
          passwordSetupLink: capture.passwordSetupLink,
          createdAt: new Date(),
          expiresAt: captureExpiry(),
        },
      })
      .returning();

    if (!record) {
      throw new Error('Test email capture insert/update failed.');
    }

    return record;
  },

  async findLatestUnexpired(params: {
    email: string;
    runId: string;
    now?: Date;
  }): Promise<TestEmailCapture | null> {
    const db = getDb();
    const now = params.now ?? new Date();

    await this.deleteExpired(now);

    const [record] = await db
      .select()
      .from(testEmailCaptures)
      .where(
        and(
          eq(testEmailCaptures.email, params.email),
          eq(testEmailCaptures.runId, params.runId),
          eq(testEmailCaptures.deliveryMode, 'test_capture'),
          gt(testEmailCaptures.expiresAt, now),
        ),
      )
      .orderBy(desc(testEmailCaptures.createdAt))
      .limit(1);

    return record ?? null;
  },
};
