/// <reference types="bun-types/test" />

import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { sql as query } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";

import {
  polarCheckouts,
  polarWebhookEvents,
} from "../../src/lib/db/models/polar";
import type { NewPolarCheckout } from "../../src/lib/db/models/polar";
import {
  createConfirmedLocalUser,
  localDatabase,
  localSupabase,
  localUrl,
} from "../utils/local-fixtures";

// Only the server-only import guard is stubbed. Repositories and Postgres are
// real, and this file runs separately from the mocked unit tests.
mock.module("@tanstack/react-start/server-only", () => ({}));

const { PolarRepository, POLAR_CLAIM_TIMEOUT_MS } = await import(
  "../../src/lib/db/repositories/polar.repository"
);
const { BillingRepository } = await import(
  "../../src/lib/db/repositories/billing.repository"
);

const { findLifetimePurchaseByUserId } = await import("../../src/services/billing/status");

const runId = randomUUID();
const checkoutIds: string[] = [];
const eventIds: string[] = [];
const userIds: string[] = [];
const productIds: string[] = [];
const priceIds: string[] = [];
const subscriptionIds: string[] = [];
const stripeEventIds: string[] = [];
let sql: ReturnType<typeof localDatabase> | undefined;

const database = () => {
  if (!sql) throw new Error("Local database proof has not initialized.");
  return sql;
};

function postgresCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  return "cause" in error ? postgresCode(error.cause) : undefined;
}

async function rejectsWithCode(action: () => Promise<unknown>, code: string) {
  let failure: unknown;
  try {
    await action();
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeDefined();
  expect(postgresCode(failure)).toBe(code);
}

async function user(label: string) {
  const email = `polar-repository-${label}-${runId}@example.test`;
  const created = await createConfirmedLocalUser(email, `Local-${runId}!`);
  userIds.push(created.id);
  return { id: created.id, email };
}

async function checkout(overrides: Partial<NewPolarCheckout> = {}) {
  const row: NewPolarCheckout = {
    checkoutId: randomUUID(),
    environment: "sandbox",
    organizationId: randomUUID(),
    tierId: "tier-individual",
    productId: randomUUID(),
    priceId: randomUUID(),
    catalogAmount: 12345,
    currency: "usd",
    guest: true,
    ...overrides,
  };
  checkoutIds.push(row.checkoutId);
  await PolarRepository.createCheckout(row);
  return row;
}

function event(label: string) {
  const id = `sandbox:repository-${runId}:${label}`;
  eventIds.push(id);
  return id;
}

beforeAll(async () => {
  // Fail closed before Auth or SQL access; never run this proof on a hosted DB.
  localUrl("DATABASE_URL");
  localUrl("NEXT_PUBLIC_SUPABASE_URL");
  sql = localDatabase();
  await database()`select 1`;
}, 15_000);

afterAll(async () => {
  if (!sql) return;
  try {
    if (checkoutIds.length) {
      await sql`delete from public.polar_checkouts
        where checkout_id in ${sql(checkoutIds)}`;
      expect(
        (
          await sql`select count(*)::int as count from public.polar_checkouts
        where checkout_id in ${sql(checkoutIds)}`
        )[0]?.count,
      ).toBe(0);
    }
    if (eventIds.length) {
      await sql`delete from public.polar_webhook_events
        where event_id in ${sql(eventIds)}`;
      expect(
        (
          await sql`select count(*)::int as count from public.polar_webhook_events
        where event_id in ${sql(eventIds)}`
        )[0]?.count,
      ).toBe(0);
    }
    if (subscriptionIds.length)
      await sql`delete from public.subscriptions where id in ${sql(subscriptionIds)}`;
    if (stripeEventIds.length)
      await sql`delete from public.stripe_webhook_events where event_id in ${sql(stripeEventIds)}`;
    for (const id of userIds) {
      await sql`delete from public.customers where user_id = ${id}`;
      await sql`delete from public.organizations where owner_user_id = ${id}`;
      await sql`delete from public.users where id = ${id}`;
      const { error } = await localSupabase().auth.admin.deleteUser(id);
      if (error) throw error;
      expect(
        (
          await sql`select count(*)::int as count from auth.users
        where id = ${id}`
        )[0]?.count,
      ).toBe(0);
    }
    if (priceIds.length)
      await sql`delete from public.prices where id in ${sql(priceIds)}`;
    if (productIds.length)
      await sql`delete from public.products where id in ${sql(productIds)}`;
    for (const [table, column, ids] of [
      ["subscriptions", "id", subscriptionIds],
      ["stripe_webhook_events", "event_id", stripeEventIds],
      ["prices", "id", priceIds],
      ["products", "id", productIds],
    ] as const) {
      if (ids.length)
        expect(
          (
            await sql`select count(*)::int as count from public.${sql(table)}
              where ${sql(column)} in ${sql([...ids])}`
          )[0]?.count,
        ).toBe(0);
    }
  } finally {
    await globalThis.__coremvpSql?.end({ timeout: 5 });
    globalThis.__coremvpSql = undefined;
    globalThis.__coremvpDb = undefined;
    await sql.end({ timeout: 5 });
  }
}, 30_000);

test("Polar SQL schema matches the model and denies direct browser-role access", async () => {
  const db = database();
  for (const model of [polarCheckouts, polarWebhookEvents]) {
    const config = getTableConfig(model);
    const columns = await db<
      {
        column_name: string;
        data_type: string;
        is_nullable: string;
        column_default: string | null;
      }[]
    >`select column_name, data_type, is_nullable, column_default
      from information_schema.columns
      where table_schema = 'public' and table_name = ${config.name}`;
    expect(columns.length).toBe(config.columns.length);
    for (const column of config.columns) {
      const stored = columns.find((value) => value.column_name === column.name);
      expect(stored).toBeDefined();
      expect(stored?.data_type).toBe(column.getSQLType());
      expect(stored?.is_nullable === "NO").toBe(column.notNull);
      expect(stored?.column_default !== null).toBe(column.hasDefault);
    }
    expect(
      (
        await db`select relrowsecurity from pg_class
      where oid = ${`public.${config.name}`}::regclass`
      )[0]?.relrowsecurity,
    ).toBe(true);
    expect(
      (
        await db`select count(*)::int as count from pg_policies
      where schemaname = 'public' and tablename = ${config.name}`
      )[0]?.count,
    ).toBe(0);
    for (const role of ["anon", "authenticated"] as const) {
      for (const operation of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
        expect(
          (
            await db`select has_table_privilege(
          ${role}, ${`public.${config.name}`}, ${operation}) as allowed`
          )[0]?.allowed,
        ).toBe(false);
      }
      const statements = [
        `select * from public.${config.name} limit 1`,
        config.name === "polar_checkouts"
          ? `insert into public.polar_checkouts
            (checkout_id, environment, organization_id, tier_id, product_id,
             price_id, catalog_amount, currency, guest)
            values ('denied', 'sandbox', 'denied', 'denied', 'denied', 'denied', 1, 'usd', true)`
          : `insert into public.polar_webhook_events
            (event_id, event_type, status, claim_token)
            values ('denied', 'order.paid', 'processing', '${randomUUID()}')`,
        `update public.${config.name} set created_at = now() where false`,
        `delete from public.${config.name} where false`,
      ];
      for (const statement of statements) {
        await rejectsWithCode(
          () =>
            db.begin(async (tx) => {
              await tx.unsafe(`set local role ${role}`);
              await tx.unsafe(statement);
            }),
          "42501",
        );
      }
    }
  }
  const defaults = await db`select table_name, column_name, column_default
    from information_schema.columns where table_schema = 'public'
    and table_name in ('polar_checkouts', 'polar_webhook_events')
    and column_default is not null`;
  expect(
    defaults.find((column) => column.column_name === "attempt_count")
      ?.column_default,
  ).toBe("1");
  expect(
    defaults.find((column) => column.column_name === "purpose")?.column_default,
  ).toBe("'lifetime'::text");
  for (const column of defaults.filter(
    (value) =>
      value.column_name !== "attempt_count" && value.column_name !== "purpose",
  ))
    expect(column.column_default).toBe("now()");
  expect([
    ...(await db`select target.relname as target, c.confdeltype as delete_action,
    array(select attname from pg_attribute where attrelid = c.conrelid
      and attnum = any(c.conkey)) as source_columns,
    array(select attname from pg_attribute where attrelid = c.confrelid
      and attnum = any(c.confkey)) as target_columns
    from pg_constraint c join pg_class target on target.oid = c.confrelid
    where c.conrelid = 'public.polar_checkouts'::regclass and c.contype = 'f'`),
  ]).toEqual([
    {
      target: "users",
      delete_action: "c",
      source_columns: ["user_id"],
      target_columns: ["id"],
    },
  ]);
});

test("Polar constraints reject impossible checkout and event states", async () => {
  const db = database();
  for (const overrides of [
    { environment: "unsupported" },
    { catalogAmount: -1 },
    { guest: false },
    { purchasedAt: new Date() },
  ]) {
    await rejectsWithCode(
      () => checkout(overrides as Partial<NewPolarCheckout>),
      "23514",
    );
  }
  for (const [status, attempts] of [
    ["unsupported", 1],
    ["processing", 0],
  ] as const) {
    const id = event(`invalid-${status}-${attempts}`);
    await rejectsWithCode(async () => {
      await db`insert into public.polar_webhook_events
        (event_id, event_type, status, claim_token, attempt_count)
        values (${id}, 'order.paid', ${status}, ${randomUUID()}, ${attempts})`;
    }, "23514");
  }
});

test("concurrent delivery claims have one owner and completed delivery stays idempotent", async () => {
  const db = database();
  const id = event("concurrent");
  const claims = await Promise.all(
    Array.from({ length: 12 }, () =>
      PolarRepository.claimEvent(id, "order.paid"),
    ),
  );
  const winners = claims.filter((claim) => claim.status === "claimed");
  expect(winners).toHaveLength(1);
  expect(claims.filter((claim) => claim.status === "processing")).toHaveLength(
    11,
  );
  const winner = winners[0];
  if (!winner || winner.status !== "claimed")
    throw new Error("Missing claim owner.");
  await PolarRepository.finishEvent(id, winner.claimToken);
  expect(await PolarRepository.claimEvent(id, "order.paid")).toEqual({
    status: "completed",
  });
  expect(
    (
      await db`select status, attempt_count from public.polar_webhook_events
    where event_id = ${id}`
    )[0],
  ).toMatchObject({ status: "completed", attempt_count: 1 });
});

test("failed claims recover once and superseded tokens cannot complete or fail the new claim", async () => {
  const db = database();
  const id = event("failed-recovery");
  const original = await PolarRepository.claimEvent(id, "order.paid");
  if (original.status !== "claimed") throw new Error("Missing initial claim.");
  await PolarRepository.finishEvent(id, original.claimToken, true);
  expect(
    (
      await db`select status, last_error from public.polar_webhook_events
    where event_id = ${id}`
    )[0],
  ).toMatchObject({ status: "failed", last_error: "processing_failed" });
  const retries = await Promise.all(
    Array.from({ length: 8 }, () =>
      PolarRepository.claimEvent(id, "order.paid"),
    ),
  );
  const winners = retries.filter((claim) => claim.status === "claimed");
  expect(winners).toHaveLength(1);
  const retry = winners[0];
  if (!retry || retry.status !== "claimed")
    throw new Error("Missing retry claim.");
  expect(retry.claimToken).not.toBe(original.claimToken);
  for (const failed of [false, true])
    await expect(
      PolarRepository.finishEvent(id, original.claimToken, failed),
    ).rejects.toThrow("Polar event claim no longer owned.");
  expect(
    (
      await db`select status, claim_token, attempt_count, last_error
    from public.polar_webhook_events where event_id = ${id}`
    )[0],
  ).toMatchObject({
    status: "processing",
    claim_token: retry.claimToken,
    attempt_count: 2,
    last_error: null,
  });
  await PolarRepository.finishEvent(id, retry.claimToken);
});

test("processing claims recover at the stale boundary with one fenced replacement", async () => {
  const db = database();
  const id = event("stale-recovery");
  const now = new Date();
  const original = await PolarRepository.claimEvent(id, "order.paid", now);
  if (original.status !== "claimed") throw new Error("Missing initial claim.");
  expect(
    await PolarRepository.claimEvent(
      id,
      "order.paid",
      new Date(now.getTime() + POLAR_CLAIM_TIMEOUT_MS - 1),
    ),
  ).toEqual({ status: "processing" });
  const claims = await Promise.all(
    Array.from({ length: 8 }, () =>
      PolarRepository.claimEvent(
        id,
        "order.paid",
        new Date(now.getTime() + POLAR_CLAIM_TIMEOUT_MS),
      ),
    ),
  );
  const winners = claims.filter((claim) => claim.status === "claimed");
  expect(winners).toHaveLength(1);
  const retry = winners[0];
  if (!retry || retry.status !== "claimed")
    throw new Error("Missing stale recovery owner.");
  for (const failed of [false, true])
    await expect(
      PolarRepository.finishEvent(id, original.claimToken, failed),
    ).rejects.toThrow("Polar event claim no longer owned.");
  expect(
    (
      await db`select status, claim_token, attempt_count
    from public.polar_webhook_events where event_id = ${id}`
    )[0],
  ).toMatchObject({
    status: "processing",
    claim_token: retry.claimToken,
    attempt_count: 2,
  });
  await PolarRepository.finishEvent(id, retry.claimToken);
});

test("concurrent purchase assignment has one immutable buyer, customer, order and date", async () => {
  const buyers = await Promise.all([user("buyer-a"), user("buyer-b")]);
  const saved = await checkout();
  const input = {
    checkoutId: saved.checkoutId,
    orderId: randomUUID(),
    customerId: randomUUID(),
    purchasedAt: new Date("2026-01-02T03:04:05.000Z"),
  };
  expect(await PolarRepository.findCheckout(saved.checkoutId)).toMatchObject({
    purchasedAt: null,
  });
  const results = await Promise.allSettled(
    buyers.map((buyer) =>
      PolarRepository.recordPurchase({
        ...input,
        userId: buyer.id,
        email: buyer.email,
      }),
    ),
  );
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  const winningIndex = results.findIndex(
    (result) => result.status === "fulfilled",
  );
  const winner = buyers[winningIndex]!;
  const other = buyers[1 - winningIndex]!;
  const bound = { ...input, userId: winner.id, email: winner.email };
  const rejected = results.find((result) => result.status === "rejected");
  expect(rejected?.status === "rejected" && rejected.reason.message).toBe(
    "Polar purchase binding conflict.",
  );
  const original = await PolarRepository.findCheckout(saved.checkoutId);
  expect(original).toMatchObject(bound);
  expect(
    await PolarRepository.recordPurchase({
      ...bound,
      purchasedAt: new Date("2026-02-03T04:05:06.000Z"),
    }),
  ).toMatchObject(bound);
  for (const changed of [
    { userId: other.id, email: other.email },
    { customerId: randomUUID() },
    { orderId: randomUUID() },
  ]) {
    await expect(
      PolarRepository.recordPurchase({ ...bound, ...changed }),
    ).rejects.toThrow("Polar purchase binding conflict.");
    expect(await PolarRepository.findCheckout(saved.checkoutId)).toEqual(
      original,
    );
  }
  expect(await PolarRepository.findPurchase(winner.id)).toMatchObject(bound);
  expect(await PolarRepository.findPurchase(other.id)).toBeNull();
}, 15_000);

test("one provider order cannot grant through two competing checkouts", async () => {
  const buyer = await user("unique-order");
  const saved = await Promise.all([checkout(), checkout()]);
  const orderId = randomUUID();
  const input = {
    orderId,
    customerId: randomUUID(),
    userId: buyer.id,
    email: buyer.email,
    purchasedAt: new Date(),
  };
  const results = await Promise.allSettled(
    saved.map((row) =>
      PolarRepository.recordPurchase({ ...input, checkoutId: row.checkoutId }),
    ),
  );
  expect(
    results.filter((result) => result.status === "fulfilled"),
  ).toHaveLength(1);
  const rejected = results.find((result) => result.status === "rejected");
  expect(rejected?.status === "rejected" && postgresCode(rejected.reason)).toBe(
    "23505",
  );
  const rows = await Promise.all(
    saved.map((row) => PolarRepository.findCheckout(row.checkoutId)),
  );
  expect(
    rows.filter((row) => row?.orderId === orderId && row.purchasedAt),
  ).toHaveLength(1);
  expect(
    rows.filter((row) => row?.orderId === null && row.purchasedAt === null),
  ).toHaveLength(1);
}, 15_000);

test("shared lifetime reader uses a persisted purchase and preserves retained Stripe ownership", async () => {
  const db = database();
  const buyer = await user("reader");
  const saved = await checkout({
    guest: false,
    userId: buyer.id,
    email: buyer.email,
  });
  expect(
    await findLifetimePurchaseByUserId(buyer.id),
  ).toBeNull();
  const purchasedAt = new Date("2026-03-04T05:06:07.000Z");
  await PolarRepository.recordPurchase({
    checkoutId: saved.checkoutId,
    orderId: randomUUID(),
    customerId: randomUUID(),
    userId: buyer.id,
    email: buyer.email,
    purchasedAt,
  });
  expect(
    await findLifetimePurchaseByUserId(buyer.id),
  ).toEqual({
    provider: "polar",
    priceId: null,
    tierId: saved.tierId,
    purchasedAt,
  });
  const productId = `prod_repository_${runId}`;
  const priceId = `price_repository_${runId}`;
  productIds.push(productId);
  priceIds.push(priceId);
  await db`insert into public.products (id, active, name)
    values (${productId}, true, 'Retained lifetime offer')`;
  await db`insert into public.prices
    (id, active, currency, product_id, type, unit_amount)
    values (${priceId}, true, 'usd', ${productId}, 'one_time', 23456)`;
  // A customer created for Stripe authentication/portal ownership is not a purchase.
  await db`insert into public.customers (user_id, stripe_customer_id)
    values (${buyer.id}, ${`cus_repository_${runId}`})`;
  expect(
    (await findLifetimePurchaseByUserId(buyer.id))?.provider,
  ).toBe("polar");
  const stripePurchasedAt = new Date("2025-04-05T06:07:08.000Z");
  await db`update public.customers set price_id = ${priceId}, purchased_at = ${stripePurchasedAt}
    where user_id = ${buyer.id}`;
  expect(
    await findLifetimePurchaseByUserId(buyer.id),
  ).toEqual({
    provider: "stripe",
    priceId,
    tierId: null,
    purchasedAt: stripePurchasedAt,
  });
  expect(await BillingRepository.findCustomerByUserId(buyer.id)).toMatchObject({
    stripeCustomerId: `cus_repository_${runId}`,
    priceId,
    purchasedAt: stripePurchasedAt,
  });
  expect(await PolarRepository.findPurchase(buyer.id)).toMatchObject({
    checkoutId: saved.checkoutId,
    purchasedAt,
  });
}, 15_000);

test("complete additive Polar migration chain preserves retained Stripe rows and real readers", async () => {
  const db = database();
  const buyer = await user("migration");
  const productId = `prod_migration_${runId}`;
  const priceId = `price_migration_${runId}`;
  const subscriptionId = `sub_migration_${runId}`;
  const stripeEventId = `evt_migration_${runId}`;
  productIds.push(productId);
  priceIds.push(priceId);
  subscriptionIds.push(subscriptionId);
  stripeEventIds.push(stripeEventId);
  const purchasedAt = new Date("2025-05-06T07:08:09.000Z");
  await db`insert into public.products (id, active, name)
    values (${productId}, true, 'Retained catalog')`;
  await db`insert into public.prices
    (id, active, currency, product_id, type, unit_amount)
    values (${priceId}, true, 'usd', ${productId}, 'one_time', 34567)`;
  await db`insert into public.customers
    (user_id, stripe_customer_id, price_id, purchased_at)
    values (${buyer.id}, ${`cus_migration_${runId}`}, ${priceId}, ${purchasedAt})`;
  await db`insert into public.subscriptions
    (id, user_id, status, price_id, quantity, created, current_period_start, current_period_end)
    values (${subscriptionId}, ${buyer.id}, 'active', ${priceId}, 1,
      now(), now(), now() + interval '1 month')`;
  await db`insert into public.stripe_webhook_events
    (event_id, event_type, status, attempt_count)
    values (${stripeEventId}, 'checkout.session.completed', 'completed', 3)`;
  const original = {
    products:
      await db`select to_jsonb(r) as row from public.products r where id = ${productId}`,
    prices:
      await db`select to_jsonb(r) as row from public.prices r where id = ${priceId}`,
    customers:
      await db`select to_jsonb(r) as row from public.customers r where user_id = ${buyer.id}`,
    subscriptions:
      await db`select to_jsonb(r) as row from public.subscriptions r where id = ${subscriptionId}`,
    events:
      await db`select to_jsonb(r) as row from public.stripe_webhook_events r where event_id = ${stripeEventId}`,
  };
  const originalLifetime = await findLifetimePurchaseByUserId(
    buyer.id,
  );
  const originalSubscription =
    await BillingRepository.findActiveSubscriptionByUserId(buyer.id);
  const originalCustomer = await BillingRepository.findCustomerByUserId(
    buyer.id,
  );
  expect(originalLifetime).toEqual({
    provider: "stripe",
    priceId,
    tierId: null,
    purchasedAt,
  });
  expect(originalSubscription?.id).toBe(subscriptionId);
  const migrations = await Promise.all(
    [
      "20261020011328_polar_lifetime_billing.sql",
      "20261020134842_polar_subscriptions.sql",
    ].map((name) =>
      readFile(
        new URL(`../../supabase/migrations/${name}`, import.meta.url),
        "utf8",
      ),
    ),
  );
  const savedSchema = `polar_migration_saved_${runId.replaceAll("-", "")}`;
  const normalDb = globalThis.__coremvpDb;
  if (!normalDb) throw new Error("Repository database has not initialized.");
  class RollbackProof extends Error {}
  let verified = false;
  try {
    await normalDb.transaction(async (tx) => {
      // Move only the new tables away. The complete pre-feature public schema
      // and retained Stripe rows remain real; DDL and all proof writes roll back.
      await tx.execute(query.raw(`create schema ${savedSchema}`));
      await tx.execute(
        query.raw(
          `alter table public.polar_subscriptions set schema ${savedSchema}`,
        ),
      );
      await tx.execute(
        query.raw(
          `alter table public.polar_checkouts set schema ${savedSchema}`,
        ),
      );
      await tx.execute(
        query.raw(
          `alter table public.polar_webhook_events set schema ${savedSchema}`,
        ),
      );
      expect(
        (
          await tx.execute(
            query`select to_regclass('public.polar_checkouts') as name`,
          )
        )[0]?.name,
      ).toBeNull();
      for (const migration of migrations)
        await tx.execute(query.raw(migration));
      expect(
        (
          await tx.execute(
            query`select to_regclass('public.polar_checkouts') as name`,
          )
        )[0]?.name,
      ).toBe("polar_checkouts");
      expect([
        ...(await tx.execute(
          query`select to_jsonb(r) as row from public.products r where id = ${productId}`,
        )),
      ]).toEqual([...original.products]);
      expect([
        ...(await tx.execute(
          query`select to_jsonb(r) as row from public.prices r where id = ${priceId}`,
        )),
      ]).toEqual([...original.prices]);
      expect([
        ...(await tx.execute(
          query`select to_jsonb(r) as row from public.customers r where user_id = ${buyer.id}`,
        )),
      ]).toEqual([...original.customers]);
      expect([
        ...(await tx.execute(
          query`select to_jsonb(r) as row from public.subscriptions r where id = ${subscriptionId}`,
        )),
      ]).toEqual([...original.subscriptions]);
      expect([
        ...(await tx.execute(
          query`select to_jsonb(r) as row from public.stripe_webhook_events r where event_id = ${stripeEventId}`,
        )),
      ]).toEqual([...original.events]);
      // Bind the production repository to the actual transaction connection;
      // outside connections would wait on its DDL locks. No SQL is mocked.
      globalThis.__coremvpDb = tx;
      try {
        expect(
          await findLifetimePurchaseByUserId(buyer.id),
        ).toEqual(originalLifetime);
        expect(
          await BillingRepository.findActiveSubscriptionByUserId(buyer.id),
        ).toEqual(originalSubscription);
        expect(await BillingRepository.findCustomerByUserId(buyer.id)).toEqual(
          originalCustomer,
        );
        const pending = await checkout();
        expect(
          await PolarRepository.findCheckout(pending.checkoutId),
        ).toMatchObject({
          checkoutId: pending.checkoutId,
          purchasedAt: null,
        });
        expect(
          (
            await tx.execute(query`select count(*)::int as count from pg_class
          where oid in ('public.polar_checkouts'::regclass, 'public.polar_webhook_events'::regclass, 'public.polar_subscriptions'::regclass)
          and relrowsecurity`)
          )[0]?.count,
        ).toBe(3);
        for (const role of ["anon", "authenticated"]) {
          for (const table of [
            "polar_checkouts",
            "polar_webhook_events",
            "polar_subscriptions",
          ]) {
            expect(
              (
                await tx.execute(query`select has_table_privilege(${role},
              ${`public.${table}`}, 'SELECT, INSERT, UPDATE, DELETE') as allowed`)
              )[0]?.allowed,
            ).toBe(false);
          }
        }
        verified = true;
      } finally {
        globalThis.__coremvpDb = normalDb;
      }
      throw new RollbackProof();
    });
  } catch (error) {
    if (!(error instanceof RollbackProof)) throw error;
  } finally {
    globalThis.__coremvpDb = normalDb;
  }
  expect(verified).toBe(true);
  expect(
    (await db`select to_regnamespace(${savedSchema}) as name`)[0]?.name,
  ).toBeNull();
  expect(
    await findLifetimePurchaseByUserId(buyer.id),
  ).toEqual(originalLifetime);
  expect(
    await BillingRepository.findActiveSubscriptionByUserId(buyer.id),
  ).toEqual(originalSubscription);
}, 15_000);
