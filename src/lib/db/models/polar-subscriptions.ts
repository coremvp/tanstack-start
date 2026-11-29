import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

import { polarCheckouts } from "./polar";
import { users } from "./users";

export type PolarRecurringOffer = {
  tierId: string;
  billingPeriod: "monthly" | "yearly";
  productId: string;
  priceId: string;
  catalogAmount: number;
  currency: string;
};

export const polarSubscriptions = pgTable(
  "polar_subscriptions",
  {
    id: text("id").notNull(),
    environment: text("environment", {
      enum: ["sandbox", "production"],
    }).notNull(),
    organizationId: text("organization_id").notNull(),
    checkoutId: text("checkout_id")
      .notNull()
      .references(() => polarCheckouts.checkoutId),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    customerId: text("customer_id").notNull(),
    tierId: text("tier_id").notNull(),
    billingPeriod: text("billing_period", {
      enum: ["monthly", "yearly"],
    }).notNull(),
    productId: text("product_id").notNull(),
    priceId: text("price_id").notNull(),
    catalogAmount: integer("catalog_amount").notNull(),
    currency: text("currency").notNull(),
    status: text("status", {
      enum: [
        "incomplete",
        "incomplete_expired",
        "trialing",
        "active",
        "past_due",
        "canceled",
        "unpaid",
        "paused",
      ],
    }).notNull(),
    providerModifiedAt: timestamp("provider_modified_at", {
      withTimezone: true,
    }).notNull(),
    currentPeriodStart: timestamp("current_period_start", {
      withTimezone: true,
    }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", {
      withTimezone: true,
    }).notNull(),
    trialStart: timestamp("trial_start", { withTimezone: true }),
    trialEnd: timestamp("trial_end", { withTimezone: true }),
    trialVerified: boolean("trial_verified").notNull().default(false),
    cancelAtPeriodEnd: boolean("cancel_at_period_end").notNull().default(false),
    endsAt: timestamp("ends_at", { withTimezone: true }),
    endedAt: timestamp("ended_at", { withTimezone: true }),
    fundedFrom: timestamp("funded_from", { withTimezone: true }),
    fundedThrough: timestamp("funded_through", { withTimezone: true }),
    fundingOrderId: text("funding_order_id"),
    fundingItemId: text("funding_item_id"),
    fundingOrderCreatedAt: timestamp("funding_order_created_at", {
      withTimezone: true,
    }),
    fundingOffer: jsonb("funding_offer").$type<PolarRecurringOffer>(),
    reconciliationRequired: boolean("reconciliation_required")
      .notNull()
      .default(false),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => ({
    primaryKey: primaryKey({ columns: [table.environment, table.id] }),
    checkoutIdx: uniqueIndex("polar_subscriptions_checkout_id_idx").on(
      table.checkoutId,
    ),
    userIdx: index("polar_subscriptions_user_id_idx").on(table.userId),
    environmentCheck: check(
      "polar_subscriptions_environment_check",
      sql`${table.environment} in ('sandbox', 'production')`,
    ),
    periodCheck: check(
      "polar_subscriptions_period_check",
      sql`${table.billingPeriod} in ('monthly', 'yearly') and ${table.currentPeriodStart} < ${table.currentPeriodEnd}`,
    ),
    statusCheck: check(
      "polar_subscriptions_status_check",
      sql`${table.status} in ('incomplete','incomplete_expired','trialing','active','past_due','canceled','unpaid','paused')`,
    ),
    amountCheck: check(
      "polar_subscriptions_amount_check",
      sql`${table.catalogAmount} >= 0`,
    ),
    fundingCheck: check(
      "polar_subscriptions_funding_check",
      sql`(${table.fundedFrom} is null and ${table.fundedThrough} is null and ${table.fundingOrderId} is null and ${table.fundingItemId} is null and ${table.fundingOffer} is null and ${table.fundingOrderCreatedAt} is null) or
    (${table.fundedFrom} is not null and ${table.fundedThrough} is not null and ${table.fundedFrom} < ${table.fundedThrough} and ${table.fundingOrderId} is not null and ${table.fundingItemId} is not null and ${table.fundingOffer} is not null and ${table.fundingOrderCreatedAt} is not null)`,
    ),
  }),
);

export type PolarSubscription = typeof polarSubscriptions.$inferSelect;
export type NewPolarSubscription = typeof polarSubscriptions.$inferInsert;
