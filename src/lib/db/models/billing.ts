import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

import {
  pricingPlanIntervals,
  pricingTypes,
  onboardingEmailDeliveryStatuses,
  stripeWebhookEventStatuses,
  subscriptionStatuses,
  type JsonValue,
} from '../types';
import { users } from './users';

export const pricingPlanIntervalEnum = pgEnum(
  'pricing_plan_interval',
  pricingPlanIntervals,
);
export const pricingTypeEnum = pgEnum('pricing_type', pricingTypes);
export const subscriptionStatusEnum = pgEnum(
  'subscription_status',
  subscriptionStatuses,
);
export const stripeWebhookEventStatusEnum = pgEnum(
  'stripe_webhook_event_status',
  stripeWebhookEventStatuses,
);
export const onboardingEmailDeliveryStatusEnum = pgEnum(
  'onboarding_email_delivery_status',
  onboardingEmailDeliveryStatuses,
);

export const products = pgTable('products', {
  id: text('id').primaryKey(),
  active: boolean('active'),
  description: text('description'),
  image: text('image'),
  metadata: jsonb('metadata').$type<JsonValue>(),
  name: text('name'),
});

export const prices = pgTable('prices', {
  id: text('id').primaryKey(),
  active: boolean('active'),
  currency: text('currency'),
  description: text('description'),
  interval: pricingPlanIntervalEnum('interval'),
  intervalCount: integer('interval_count'),
  metadata: jsonb('metadata').$type<JsonValue>(),
  productId: text('product_id').references(() => products.id),
  trialPeriodDays: integer('trial_period_days'),
  type: pricingTypeEnum('type'),
  unitAmount: integer('unit_amount'),
});

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    stripeCustomerId: text('stripe_customer_id'),
    priceId: text('price_id').references(() => prices.id),
    purchasedAt: timestamp('purchased_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }),
  },
  (table) => ({
    userIdx: uniqueIndex('customers_user_id_idx').on(table.userId),
    stripeIdx: uniqueIndex('customers_stripe_customer_id_idx').on(
      table.stripeCustomerId,
    ),
  }),
);

export const subscriptions = pgTable('subscriptions', {
  id: text('id').primaryKey(),
  cancelAt: timestamp('cancel_at', { withTimezone: true }),
  cancelAtPeriodEnd: boolean('cancel_at_period_end'),
  canceledAt: timestamp('canceled_at', { withTimezone: true }),
  created: timestamp('created', { withTimezone: true }).notNull(),
  currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }).notNull(),
  currentPeriodStart: timestamp('current_period_start', {
    withTimezone: true,
  }).notNull(),
  endedAt: timestamp('ended_at', { withTimezone: true }),
  metadata: jsonb('metadata').$type<JsonValue>(),
  priceId: text('price_id').references(() => prices.id),
  quantity: integer('quantity'),
  status: subscriptionStatusEnum('status'),
  trialEnd: timestamp('trial_end', { withTimezone: true }),
  trialStart: timestamp('trial_start', { withTimezone: true }),
  userId: uuid('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
});

export const stripeWebhookEvents = pgTable(
  'stripe_webhook_events',
  {
    eventId: text('event_id').primaryKey(),
    eventType: text('event_type').notNull(),
    status: stripeWebhookEventStatusEnum('status').notNull(),
    attemptCount: integer('attempt_count').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    statusIdx: index('idx_stripe_webhook_events_status').on(table.status),
    updatedAtIdx: index('idx_stripe_webhook_events_updated_at').on(
      table.updatedAt,
    ),
  }),
);

export const testEmailCaptures = pgTable(
  'test_email_captures',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: text('run_id').notNull(),
    email: text('email').notNull(),
    checkoutSessionId: text('checkout_session_id').notNull(),
    deliveryMode: text('delivery_mode').notNull().default('test_capture'),
    subject: text('subject').notNull(),
    html: text('html').notNull(),
    text: text('text').notNull(),
    passwordSetupLink: text('password_setup_link').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => ({
    checkoutSessionIdx: uniqueIndex(
      'idx_test_email_captures_checkout_session',
    ).on(table.checkoutSessionId),
    expiresAtIdx: index('idx_test_email_captures_expires_at').on(
      table.expiresAt,
    ),
    lookupIdx: index('idx_test_email_captures_lookup').on(
      table.email,
      table.runId,
      table.createdAt,
    ),
  }),
);

export const onboardingEmailDeliveries = pgTable(
  'onboarding_email_deliveries',
  {
    checkoutSessionId: text('checkout_session_id').primaryKey(),
    email: text('email').notNull(),
    deliveryMode: text('delivery_mode').notNull(),
    status: onboardingEmailDeliveryStatusEnum('status').notNull(),
    idempotencyKey: text('idempotency_key').notNull(),
    e2eRunId: text('e2e_run_id'),
    passwordSetupLink: text('password_setup_link'),
    providerMessageId: text('provider_message_id'),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => ({
    emailIdx: index('idx_onboarding_email_deliveries_email').on(table.email),
    statusIdx: index('idx_onboarding_email_deliveries_status').on(table.status),
  }),
);

export const productsRelations = relations(products, ({ many }) => ({
  prices: many(prices),
}));

export const pricesRelations = relations(prices, ({ many, one }) => ({
  customers: many(customers),
  product: one(products, {
    fields: [prices.productId],
    references: [products.id],
  }),
  subscriptions: many(subscriptions),
}));

export const customersRelations = relations(customers, ({ one }) => ({
  price: one(prices, {
    fields: [customers.priceId],
    references: [prices.id],
  }),
  user: one(users, {
    fields: [customers.userId],
    references: [users.id],
  }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  price: one(prices, {
    fields: [subscriptions.priceId],
    references: [prices.id],
  }),
  user: one(users, {
    fields: [subscriptions.userId],
    references: [users.id],
  }),
}));

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type Price = typeof prices.$inferSelect;
export type NewPrice = typeof prices.$inferInsert;
export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;
export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;
export type StripeWebhookEvent = typeof stripeWebhookEvents.$inferSelect;
export type NewStripeWebhookEvent = typeof stripeWebhookEvents.$inferInsert;
export type TestEmailCapture = typeof testEmailCaptures.$inferSelect;
export type NewTestEmailCapture = typeof testEmailCaptures.$inferInsert;
export type OnboardingEmailDelivery =
  typeof onboardingEmailDeliveries.$inferSelect;
export type NewOnboardingEmailDelivery =
  typeof onboardingEmailDeliveries.$inferInsert;
