import '@tanstack/react-start/server-only';

import { eq } from 'drizzle-orm';

import { getDb } from '../database';
import { users, type NewUser, type User } from '../models';
import type { JsonValue } from '../types';

export const UserRepository = {
  async findById(userId: string): Promise<User | null> {
    const db = getDb();

    return (
      (await db.query.users.findFirst({
        where: (fields, { eq }) => eq(fields.id, userId),
      })) ?? null
    );
  },

  async upsert(user: NewUser): Promise<User> {
    const db = getDb();

    const [record] = await db
      .insert(users)
      .values(user)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          avatarUrl: user.avatarUrl ?? null,
          email: user.email,
          fullName: user.fullName ?? null,
        },
      })
      .returning();

    if (!record) {
      throw new Error('User insert/update failed.');
    }

    return record;
  },

  async updateBillingDetails(
    userId: string,
    billingDetails: {
      billingAddress: JsonValue;
      paymentMethod: JsonValue;
    },
  ) {
    const db = getDb();

    await db
      .update(users)
      .set({
        billingAddress: billingDetails.billingAddress,
        paymentMethod: billingDetails.paymentMethod,
      })
      .where(eq(users.id, userId));
  },
};
