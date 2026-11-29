import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { users } from "./users";

export const polarCheckouts = pgTable(
  "polar_checkouts",
  {
    checkoutId: text("checkout_id").primaryKey(),
    purpose: text("purpose", { enum: ["lifetime", "subscription"] })
      .notNull()
      .default("lifetime"),
    billingPeriod: text("billing_period", { enum: ["monthly", "yearly"] }),
    subscriptionId: text("subscription_id"),
    environment: text("environment", {
      enum: ["sandbox", "production"],
    }).notNull(),
    organizationId: text("organization_id").notNull(),
    tierId: text("tier_id").notNull(),
    productId: text("product_id").notNull(),
    priceId: text("price_id").notNull(),
    catalogAmount: integer("catalog_amount").notNull(),
    currency: text("currency").notNull(),
    guest: boolean("guest").notNull(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "cascade" }),
    email: text("email"),
    customerId: text("customer_id"),
    orderId: text("order_id"),
    purchasedAt: timestamp("purchased_at", { withTimezone: true }),
    e2eRunId: text("e2e_run_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    orderIdx: uniqueIndex("polar_checkouts_order_id_idx").on(table.orderId),
    userIdx: index("polar_checkouts_user_id_idx").on(table.userId),
    environmentCheck: check(
      "polar_checkouts_environment_check",
      sql`${table.environment} in ('sandbox', 'production')`,
    ),
    amountCheck: check(
      "polar_checkouts_catalog_amount_check",
      sql`${table.catalogAmount} >= 0`,
    ),
    buyerCheck: check(
      "polar_checkouts_buyer_check",
      sql`${table.guest} or (${table.userId} is not null and ${table.email} is not null)`,
    ),
    purchaseCheck: check(
      "polar_checkouts_purchase_check",
      sql`${table.purchasedAt} is null or (${table.orderId} is not null and ${table.userId} is not null and ${table.customerId} is not null and ${table.email} is not null)`,
    ),
    purposeCheck: check(
      "polar_checkouts_purpose_check",
      sql`${table.purpose} in ('lifetime', 'subscription') and
        (${table.purpose} = 'lifetime' or (${table.guest} = false and ${table.billingPeriod} is not null and ${table.billingPeriod} in ('monthly', 'yearly') and ${table.purchasedAt} is null))`,
    ),
  }),
);

export const polarWebhookEvents = pgTable(
  "polar_webhook_events",
  {
    eventId: text("event_id").primaryKey(),
    eventType: text("event_type").notNull(),
    status: text("status", {
      enum: ["processing", "completed", "failed"],
    }).notNull(),
    claimToken: uuid("claim_token").notNull(),
    attemptCount: integer("attempt_count").notNull().default(1),
    lastError: text("last_error"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    statusCheck: check(
      "polar_webhook_events_status_check",
      sql`${table.status} in ('processing', 'completed', 'failed')`,
    ),
    attemptsCheck: check(
      "polar_webhook_events_attempt_count_check",
      sql`${table.attemptCount} > 0`,
    ),
  }),
);

export type PolarCheckout = typeof polarCheckouts.$inferSelect;
export type NewPolarCheckout = typeof polarCheckouts.$inferInsert;
