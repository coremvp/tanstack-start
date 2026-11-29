import { jsonb, pgTable, text, uuid } from 'drizzle-orm/pg-core';

import type { JsonValue } from '../types';

export const users = pgTable('users', {
  id: uuid('id').primaryKey(),
  email: text('email').notNull(),
  fullName: text('full_name'),
  avatarUrl: text('avatar_url'),
  billingAddress: jsonb('billing_address').$type<JsonValue>(),
  paymentMethod: jsonb('payment_method').$type<JsonValue>(),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
