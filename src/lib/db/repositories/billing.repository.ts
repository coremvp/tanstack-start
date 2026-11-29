import "@tanstack/react-start/server-only";

import { and, eq, inArray, isNotNull } from "drizzle-orm";

import { getDb } from "../database";
import {
  customers,
  prices,
  products,
  subscriptions,
  type NewCustomer,
  type NewPrice,
  type NewProduct,
  type NewSubscription,
  type Price,
  type Product,
} from "../models";

type ProductWithPrices = Product & { prices: Price[] };

const getMetadataIndex = (metadata: unknown) => {
  if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
    return Number.MAX_SAFE_INTEGER;
  }

  const rawValue = (metadata as Record<string, unknown>).index;
  const parsedValue =
    typeof rawValue === "number" ? rawValue : Number(rawValue ?? Number.NaN);

  return Number.isFinite(parsedValue) ? parsedValue : Number.MAX_SAFE_INTEGER;
};

export const BillingRepository = {
  async listActiveProducts(): Promise<ProductWithPrices[]> {
    const db = getDb();
    const rows = await db.query.products.findMany({
      with: {
        prices: {
          where: (fields, { eq }) => eq(fields.active, true),
        },
      },
      where: (fields, { eq }) => eq(fields.active, true),
    });

    return rows
      .map((product) => ({
        ...product,
        prices: [...product.prices].sort(
          (left, right) =>
            (left.unitAmount ?? Number.MAX_SAFE_INTEGER) -
            (right.unitAmount ?? Number.MAX_SAFE_INTEGER),
        ),
      }))
      .sort(
        (left, right) =>
          getMetadataIndex(left.metadata) - getMetadataIndex(right.metadata),
      );
  },

  async findPriceById(priceId: string) {
    const db = getDb();

    return (
      (await db.query.prices.findFirst({
        where: (fields, { eq }) => eq(fields.id, priceId),
      })) ?? null
    );
  },

  async findCustomerByUserId(userId: string) {
    const db = getDb();

    return (
      (await db.query.customers.findFirst({
        where: (fields, { eq }) => eq(fields.userId, userId),
      })) ?? null
    );
  },

  async findCustomerByStripeId(stripeCustomerId: string) {
    const db = getDb();

    return (
      (await db.query.customers.findFirst({
        where: (fields, { eq }) =>
          eq(fields.stripeCustomerId, stripeCustomerId),
      })) ?? null
    );
  },

  async findLifetimePurchaseByUserId(userId: string) {
    const db = getDb();

    const stripePurchase =
      (await db.query.customers.findFirst({
        where: and(
          eq(customers.userId, userId),
          isNotNull(customers.priceId),
          isNotNull(customers.purchasedAt),
        ),
      })) ?? null;
    if (stripePurchase)
      return {
        provider: "stripe" as const,
        priceId: stripePurchase.priceId,
        tierId: null,
        purchasedAt: stripePurchase.purchasedAt,
      };
    return null;
  },

  async findActiveSubscriptionByUserId(userId: string) {
    const db = getDb();

    return (
      (await db.query.subscriptions.findFirst({
        with: {
          price: {
            with: {
              product: true,
            },
          },
        },
        where: and(
          eq(subscriptions.userId, userId),
          inArray(subscriptions.status, ["trialing", "active"]),
        ),
      })) ?? null
    );
  },

  async listSubscriptionsByUserId(userId: string) {
    return getDb().query.subscriptions.findMany({
      where: (fields, { eq }) => eq(fields.userId, userId),
      with: { price: { with: { product: true } } },
      orderBy: (fields, { asc }) => [asc(fields.created), asc(fields.id)],
    });
  },

  async upsertProduct(product: NewProduct) {
    const db = getDb();
    const [record] = await db
      .insert(products)
      .values(product)
      .onConflictDoUpdate({
        target: products.id,
        set: {
          active: product.active ?? null,
          description: product.description ?? null,
          image: product.image ?? null,
          metadata: product.metadata ?? null,
          name: product.name ?? null,
        },
      })
      .returning();

    if (!record) {
      throw new Error("Product insert/update failed.");
    }

    return record;
  },

  async upsertPrice(price: NewPrice) {
    const db = getDb();
    const [record] = await db
      .insert(prices)
      .values(price)
      .onConflictDoUpdate({
        target: prices.id,
        set: {
          active: price.active ?? null,
          currency: price.currency ?? null,
          description: price.description ?? null,
          interval: price.interval ?? null,
          intervalCount: price.intervalCount ?? null,
          metadata: price.metadata ?? null,
          productId: price.productId ?? null,
          trialPeriodDays: price.trialPeriodDays ?? null,
          type: price.type ?? null,
          unitAmount: price.unitAmount ?? null,
        },
      })
      .returning();

    if (!record) {
      throw new Error("Price insert/update failed.");
    }

    return record;
  },

  async deleteProduct(productId: string) {
    const db = getDb();

    await db.delete(products).where(eq(products.id, productId));
  },

  async deletePrice(priceId: string) {
    const db = getDb();

    await db.delete(prices).where(eq(prices.id, priceId));
  },

  async upsertCustomer({
    priceId,
    purchasedAt,
    stripeCustomerId,
    userId,
  }: Pick<NewCustomer, "stripeCustomerId" | "userId"> &
    Partial<Pick<NewCustomer, "priceId" | "purchasedAt">>) {
    const db = getDb();
    const values = {
      stripeCustomerId,
      userId,
      ...(priceId !== undefined ? { priceId: priceId ?? null } : {}),
      ...(purchasedAt !== undefined
        ? { purchasedAt: purchasedAt ?? new Date() }
        : {}),
    };
    const updateValues = {
      stripeCustomerId,
      updatedAt: new Date(),
      ...(priceId !== undefined ? { priceId: priceId ?? null } : {}),
      ...(purchasedAt !== undefined
        ? { purchasedAt: purchasedAt ?? new Date() }
        : {}),
    };

    const [record] = await db
      .insert(customers)
      .values(values)
      .onConflictDoUpdate({
        target: customers.userId,
        set: updateValues,
      })
      .returning();

    if (!record) {
      throw new Error("Customer record creation failed.");
    }

    return record;
  },

  async updateCustomerStripeId(userId: string, stripeCustomerId: string) {
    const db = getDb();

    await db
      .update(customers)
      .set({
        stripeCustomerId,
        updatedAt: new Date(),
      })
      .where(eq(customers.userId, userId));
  },

  async markCustomerPurchaseByStripeId(
    stripeCustomerId: string,
    { priceId, purchasedAt }: Pick<NewCustomer, "priceId" | "purchasedAt">,
  ) {
    const db = getDb();
    const [record] = await db
      .update(customers)
      .set({
        priceId: priceId ?? null,
        purchasedAt: purchasedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(customers.stripeCustomerId, stripeCustomerId))
      .returning();

    if (!record) {
      throw new Error("Customer purchase update failed.");
    }

    return record;
  },

  async upsertSubscription(subscription: NewSubscription) {
    const db = getDb();
    const [record] = await db
      .insert(subscriptions)
      .values(subscription)
      .onConflictDoUpdate({
        target: subscriptions.id,
        set: {
          cancelAt: subscription.cancelAt ?? null,
          cancelAtPeriodEnd: subscription.cancelAtPeriodEnd ?? null,
          canceledAt: subscription.canceledAt ?? null,
          created: subscription.created,
          currentPeriodEnd: subscription.currentPeriodEnd,
          currentPeriodStart: subscription.currentPeriodStart,
          endedAt: subscription.endedAt ?? null,
          metadata: subscription.metadata ?? null,
          priceId: subscription.priceId ?? null,
          quantity: subscription.quantity ?? null,
          status: subscription.status ?? null,
          trialEnd: subscription.trialEnd ?? null,
          trialStart: subscription.trialStart ?? null,
          userId: subscription.userId,
        },
      })
      .returning();

    if (!record) {
      throw new Error("Subscription insert/update failed.");
    }

    return record;
  },
};
