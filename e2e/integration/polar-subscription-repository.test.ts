/// <reference types="bun-types/test" />

import { afterAll, beforeAll, expect, mock, test } from "bun:test";
import { sql as query } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";

import {
  polarSubscriptions,
  type PolarRecurringOffer,
  type PolarSubscription,
} from "../../src/lib/db/models/polar-subscriptions";
import type { NewPolarCheckout } from "../../src/lib/db/models/polar";
import type { PolarSubscriptionState } from "../../src/lib/db/repositories/polar-subscription.repository";
import {
  isPolarSubscriptionEligible,
  type PolarFundingCandidate,
} from "../../src/services/billing/polar-subscription-policy";
import {
  createConfirmedLocalUser,
  localDatabase,
  localSupabase,
  localUrl,
} from "../utils/local-fixtures";

// The server-only import guard is stubbed. Repositories, transactions and
// access checks below run the real production code.
mock.module("@tanstack/react-start/server-only", () => ({}));
const { PolarRepository } = await import(
  "../../src/lib/db/repositories/polar.repository"
);
const { PolarSubscriptionRepository } = await import(
  "../../src/lib/db/repositories/polar-subscription.repository"
);
const { BillingRepository } = await import(
  "../../src/lib/db/repositories/billing.repository"
);
const { readBillingRelationships } = await import(
  "../../src/services/billing/status"
);

const { findLifetimePurchaseByUserId } = await import("../../src/services/billing/status");

const runId = randomUUID();
const now = new Date();
now.setMilliseconds(321);
const day = 86_400_000;
const at = (days: number) => new Date(now.getTime() + days * day);
const users: { id: string; email: string }[] = [];
const checkoutIds: string[] = [];
const subscriptionIds: string[] = [];
const stripeProducts: string[] = [];
const stripePrices: string[] = [];
const stripeSubscriptions: string[] = [];
let sql: ReturnType<typeof localDatabase> | undefined;

function database() {
  if (!sql) throw new Error("Local subscription proof has not initialized.");
  return sql;
}

function code(error: unknown): string | undefined {
  if (!error || typeof error !== "object") return undefined;
  if ("code" in error && typeof error.code === "string") return error.code;
  return "cause" in error ? code(error.cause) : undefined;
}

async function rejectsSql(action: () => Promise<unknown>, expected: string) {
  let failure: unknown;
  try {
    await action();
  } catch (error) {
    failure = error;
  }
  expect(failure).toBeDefined();
  expect(code(failure)).toBe(expected);
}

async function buyer(label: string) {
  const email = `polar-subscriptions-${label}-${runId}@example.test`;
  const created = await createConfirmedLocalUser(email, `Local-${runId}!`);
  const result = { id: created.id, email };
  users.push(result);
  return result;
}

function offer(
  billingPeriod: "monthly" | "yearly" = "monthly",
): PolarRecurringOffer {
  return {
    tierId: "tier-pro",
    billingPeriod,
    productId: randomUUID(),
    priceId: randomUUID(),
    catalogAmount: billingPeriod === "monthly" ? 12345 : 123450,
    currency: "usd",
  };
}

async function checkout(
  user: { id: string; email: string },
  approved = offer(),
  overrides: Partial<NewPolarCheckout> = {},
) {
  const row: NewPolarCheckout = {
    checkoutId: randomUUID(),
    environment: "sandbox",
    organizationId: randomUUID(),
    purpose: "subscription",
    guest: false,
    userId: user.id,
    email: user.email,
    ...approved,
    ...overrides,
  };
  checkoutIds.push(row.checkoutId);
  await PolarRepository.createCheckout(row);
  return row;
}

async function scenario(
  label: string,
  approved = offer(),
  options: {
    user?: { id: string; email: string };
    environment?: "sandbox" | "production";
  } = {},
) {
  const user = options.user ?? (await buyer(label));
  const saved = await checkout(user, approved, {
    environment: options.environment ?? "sandbox",
  });
  const state: PolarSubscriptionState = {
    id: randomUUID(),
    environment: saved.environment,
    organizationId: saved.organizationId,
    checkoutId: saved.checkoutId,
    userId: user.id,
    customerId: randomUUID(),
    ...approved,
    status: "active",
    providerModifiedAt: at(-2),
    currentPeriodStart: at(-10),
    currentPeriodEnd: at(20),
    trialStart: null,
    trialEnd: null,
    trialVerified: false,
    cancelAtPeriodEnd: false,
    endsAt: null,
    endedAt: null,
  };
  subscriptionIds.push(state.id);
  return { user, saved, state };
}

function funding(
  approved: PolarRecurringOffer,
  from = at(-10),
  through = at(20),
): PolarFundingCandidate {
  return {
    from,
    through,
    orderId: randomUUID(),
    itemId: randomUUID(),
    orderCreatedAt: at(-1),
    offer: {
      tierId: approved.tierId,
      billingPeriod: approved.billingPeriod,
      productId: approved.productId,
      priceId: approved.priceId,
      catalogAmount: approved.catalogAmount,
      currency: approved.currency,
    },
  };
}

function funded(row: PolarSubscription) {
  return {
    fundedFrom: row.fundedFrom,
    fundedThrough: row.fundedThrough,
    fundingOrderId: row.fundingOrderId,
    fundingItemId: row.fundingItemId,
    fundingOrderCreatedAt: row.fundingOrderCreatedAt,
    fundingOffer: row.fundingOffer,
  };
}

async function persisted(
  state: Pick<PolarSubscriptionState, "id" | "environment">,
) {
  const row = await PolarSubscriptionRepository.findById(
    state.id,
    state.environment,
  );
  if (!row) throw new Error("Expected persisted subscription.");
  return row;
}

async function renewalSequence(label: string, approved = offer()) {
  const fixture = await scenario(label, approved);
  const prior = funding(fixture.state, at(-90), at(-60));
  const priorState = {
    ...fixture.state,
    currentPeriodStart: prior.from,
    currentPeriodEnd: prior.through,
  };
  const original = await PolarSubscriptionRepository.reconcile(
    priorState,
    prior,
    now,
  );
  const intermediate = funding(fixture.state, at(-60), at(-30));
  const current = funding(fixture.state, at(-30), at(1));
  // Provider order creation and delivery are not effective service ordering.
  intermediate.orderCreatedAt = at(-0.25);
  current.orderCreatedAt = at(-0.5);
  const state = {
    ...fixture.state,
    providerModifiedAt: now,
    currentPeriodStart: current.from,
    currentPeriodEnd: current.through,
  };
  return { ...fixture, state, prior, intermediate, current, original };
}

beforeAll(async () => {
  localUrl("DATABASE_URL");
  localUrl("NEXT_PUBLIC_SUPABASE_URL");
  sql = localDatabase();
  await database()`select 1`;
}, 15_000);

afterAll(async () => {
  if (!sql) return;
  try {
    for (const [table, field, ids] of [
      ["polar_subscriptions", "id", subscriptionIds],
      ["subscriptions", "id", stripeSubscriptions],
      ["polar_checkouts", "checkout_id", checkoutIds],
    ] as const) {
      if (!ids.length) continue;
      await sql`delete from public.${sql(table)} where ${sql(field)} in ${sql([...ids])}`;
      expect(
        (
          await sql`select count(*)::int as count from public.${sql(table)}
        where ${sql(field)} in ${sql([...ids])}`
        )[0]?.count,
      ).toBe(0);
    }
    for (const user of users) {
      await sql`delete from public.customers where user_id = ${user.id}`;
      await sql`delete from public.organizations where owner_user_id = ${user.id}`;
      await sql`delete from public.users where id = ${user.id}`;
      const { error } = await localSupabase().auth.admin.deleteUser(user.id);
      if (error) throw error;
      expect(
        (
          await sql`select count(*)::int as count from auth.users where id = ${user.id}`
        )[0]?.count,
      ).toBe(0);
    }
    for (const [table, ids] of [
      ["prices", stripePrices],
      ["products", stripeProducts],
    ] as const) {
      if (!ids.length) continue;
      await sql`delete from public.${sql(table)} where id in ${sql([...ids])}`;
      expect(
        (
          await sql`select count(*)::int as count from public.${sql(table)}
        where id in ${sql([...ids])}`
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

test("subscription SQL matches its model and denies actual browser-role CRUD", async () => {
  const db = database();
  const config = getTableConfig(polarSubscriptions);
  const columns = await db<
    {
      column_name: string;
      data_type: string;
      is_nullable: string;
      column_default: string | null;
    }[]
  >`
    select column_name, data_type, is_nullable, column_default from information_schema.columns
    where table_schema = 'public' and table_name = 'polar_subscriptions'`;
  expect(columns.length).toBe(config.columns.length);
  for (const column of config.columns) {
    const stored = columns.find((item) => item.column_name === column.name);
    expect(stored?.data_type).toBe(column.getSQLType());
    expect(stored?.is_nullable === "NO").toBe(column.notNull);
    expect(stored?.column_default !== null).toBe(column.hasDefault);
  }
  expect(
    (
      await db`select relrowsecurity from pg_class
    where oid = 'public.polar_subscriptions'::regclass`
    )[0]?.relrowsecurity,
  ).toBe(true);
  expect(
    (
      await db`select count(*)::int as count from pg_policies
    where schemaname = 'public' and tablename = 'polar_subscriptions'`
    )[0]?.count,
  ).toBe(0);
  for (const role of ["anon", "authenticated"]) {
    for (const operation of ["SELECT", "INSERT", "UPDATE", "DELETE"]) {
      expect(
        (
          await db`select has_table_privilege(${role}, 'public.polar_subscriptions', ${operation}) as allowed`
        )[0]?.allowed,
      ).toBe(false);
    }
    for (const statement of [
      "select * from public.polar_subscriptions limit 1",
      "insert into public.polar_subscriptions default values",
      "update public.polar_subscriptions set updated_at = now() where false",
      "delete from public.polar_subscriptions where false",
    ]) {
      await rejectsSql(
        () =>
          db.begin(async (tx) => {
            await tx.unsafe(`set local role ${role}`);
            await tx.unsafe(statement);
          }),
        "42501",
      );
    }
  }
});

test("recurring bindings never become lifetime purchases and reject invalid cadence or state", async () => {
  const fixture = await scenario("purpose");
  const unfunded = await PolarSubscriptionRepository.reconcile(
    fixture.state,
    undefined,
    now,
  );
  expect(isPolarSubscriptionEligible(unfunded, now)).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription,
  ).toBeNull();
  await PolarSubscriptionRepository.reconcile(
    fixture.state,
    funding(fixture.state),
    now,
  );
  await expect(
    PolarRepository.recordPurchase({
      checkoutId: fixture.saved.checkoutId,
      orderId: randomUUID(),
      customerId: fixture.state.customerId,
      userId: fixture.user.id,
      email: fixture.user.email,
      purchasedAt: at(-1),
    }),
  ).rejects.toThrow();
  expect(await PolarRepository.findPurchase(fixture.user.id)).toBeNull();
  expect(
    await findLifetimePurchaseByUserId(fixture.user.id),
  ).toBeNull();
  expect((await persisted(fixture.state)).fundedFrom).toEqual(at(-10));
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription?.id,
  ).toBe(fixture.state.id);
  for (const overrides of [
    { purpose: "subscription", billingPeriod: null },
    { purpose: "subscription", billingPeriod: "weekly" },
    { purpose: "subscription", guest: true },
  ]) {
    await rejectsSql(
      () =>
        checkout(fixture.user, offer(), overrides as Partial<NewPolarCheckout>),
      "23514",
    );
  }
  for (const invalid of [
    { status: "unknown" },
    { catalogAmount: -1 },
    { currentPeriodEnd: fixture.state.currentPeriodStart },
  ]) {
    await rejectsSql(
      () =>
        PolarSubscriptionRepository.reconcile(
          { ...fixture.state, ...invalid } as PolarSubscriptionState,
          undefined,
          now,
        ),
      "23514",
    );
  }
  const before = await persisted(fixture.state);
  await rejectsSql(async () => {
    await database()`update public.polar_subscriptions set funded_through = null
      where environment = ${fixture.state.environment} and id = ${fixture.state.id}`;
  }, "23514");
  expect(await persisted(fixture.state)).toEqual(before);
});

test("Polar access and management select the runtime environment while retained Stripe stays eligible", async () => {
  const originalEnvironment = process.env.POLAR_ENVIRONMENT;
  const originalProvider = process.env.PAYMENT_PROVIDER;
  try {
    process.env.POLAR_ENVIRONMENT = "sandbox";
    const sandbox = await scenario("environment");
    await PolarSubscriptionRepository.reconcile(
      sandbox.state,
      funding(sandbox.state),
      now,
    );
    const sandboxLifetime = await checkout(sandbox.user, offer(), {
      purpose: "lifetime",
      tierId: "tier-individual",
      billingPeriod: null,
    });
    await PolarRepository.recordPurchase({
      checkoutId: sandboxLifetime.checkoutId,
      orderId: randomUUID(),
      customerId: randomUUID(),
      userId: sandbox.user.id,
      email: sandbox.user.email,
      purchasedAt: at(-30),
    });

    process.env.POLAR_ENVIRONMENT = "production";
    expect(await PolarRepository.findPurchase(sandbox.user.id)).toBeNull();
    expect(await PolarRepository.listPurchases(sandbox.user.id)).toEqual([]);
    expect(
      await findLifetimePurchaseByUserId(sandbox.user.id),
    ).toBeNull();
    expect(
      await PolarSubscriptionRepository.listByUserId(sandbox.user.id),
    ).toEqual([]);
    const sandboxOnly = await readBillingRelationships(sandbox.user.id, now);
    expect(sandboxOnly.subscription).toBeNull();
    expect(sandboxOnly.subscriptions).toEqual([]);
    expect(sandboxOnly.managementTargets).toEqual([]);

    const productId = `prod_environment_${runId}`;
    const priceId = `price_environment_${runId}`;
    const subscriptionId = `sub_environment_${runId}`;
    stripeProducts.push(productId);
    stripePrices.push(priceId);
    stripeSubscriptions.push(subscriptionId);
    await BillingRepository.upsertProduct({ id: productId, active: true });
    await BillingRepository.upsertPrice({
      id: priceId,
      productId,
      active: true,
      currency: "usd",
      type: "recurring",
      interval: "month",
      unitAmount: 23456,
    });
    await BillingRepository.upsertCustomer({
      userId: sandbox.user.id,
      stripeCustomerId: `cus_environment_${runId}`,
    });
    await BillingRepository.upsertSubscription({
      id: subscriptionId,
      userId: sandbox.user.id,
      status: "active",
      priceId,
      created: at(-60),
      currentPeriodStart: at(-10),
      currentPeriodEnd: at(20),
    });
    const stripe = await readBillingRelationships(sandbox.user.id, now);
    expect(stripe.subscription?.id).toBe(subscriptionId);
    expect(stripe.subscription?.eligible).toBe(true);
    expect(stripe.managementTargets.map((target) => target.id).sort()).toEqual(
      ["stripe:customer", `stripe:subscription:${subscriptionId}`].sort(),
    );

    const production = await scenario("environment-production", offer(), {
      user: sandbox.user,
      environment: "production",
    });
    await PolarSubscriptionRepository.reconcile(
      production.state,
      funding(production.state),
      now,
    );
    const productionLifetime = await checkout(sandbox.user, offer(), {
      environment: "production",
      purpose: "lifetime",
      tierId: "tier-enterprise",
      billingPeriod: null,
    });
    await PolarRepository.recordPurchase({
      checkoutId: productionLifetime.checkoutId,
      orderId: randomUUID(),
      customerId: randomUUID(),
      userId: sandbox.user.id,
      email: sandbox.user.email,
      purchasedAt: at(-15),
    });

    // Choosing Stripe for new checkout must not hide existing Polar truth.
    process.env.PAYMENT_PROVIDER = "stripe";
    expect(
      (await PolarRepository.findPurchase(sandbox.user.id))?.checkoutId,
    ).toBe(productionLifetime.checkoutId);
    expect(
      await findLifetimePurchaseByUserId(sandbox.user.id),
    ).toEqual({
      provider: "polar",
      priceId: null,
      tierId: "tier-enterprise",
      purchasedAt: at(-15),
    });
    expect(
      (await PolarSubscriptionRepository.listByUserId(sandbox.user.id)).map(
        (row) => row.id,
      ),
    ).toEqual([production.state.id]);
    const productionRelationships = await readBillingRelationships(
      sandbox.user.id,
      now,
    );
    expect(
      productionRelationships.subscriptions.find(
        (row) => row.id === production.state.id,
      )?.eligible,
    ).toBe(true);
    expect(
      productionRelationships.subscriptions.some(
        (row) => row.id === sandbox.state.id,
      ),
    ).toBe(false);
    expect(
      productionRelationships.managementTargets
        .filter((target) => target.provider === "polar")
        .map((target) => target.id)
        .sort(),
    ).toEqual(
      [
        `polar:subscription:${production.state.id}`,
        `polar:lifetime:${productionLifetime.checkoutId}`,
      ].sort(),
    );

    process.env.POLAR_ENVIRONMENT = "sandbox";
    expect(
      (await PolarRepository.findPurchase(sandbox.user.id))?.checkoutId,
    ).toBe(sandboxLifetime.checkoutId);
    const sandboxRelationships = await readBillingRelationships(
      sandbox.user.id,
      now,
    );
    expect(
      sandboxRelationships.subscriptions
        .filter((row) => row.provider === "polar")
        .map((row) => row.id),
    ).toEqual([sandbox.state.id]);
    expect(
      sandboxRelationships.managementTargets
        .filter((target) => target.provider === "polar")
        .map((target) => target.id)
        .sort(),
    ).toEqual(
      [
        `polar:subscription:${sandbox.state.id}`,
        `polar:lifetime:${sandboxLifetime.checkoutId}`,
      ].sort(),
    );
    expect(
      sandboxRelationships.subscriptions.find(
        (row) => row.id === subscriptionId,
      )?.eligible,
    ).toBe(true);
    expect((await persisted(production.state)).fundedThrough).toEqual(at(20));
    expect((await persisted(sandbox.state)).fundedThrough).toEqual(at(20));

    const polarSettings = Object.keys(process.env).filter(
      (key) => key.startsWith("POLAR_") || key === "PAYMENT_PROVIDER",
    );
    const savedSettings = polarSettings.map(
      (key) => [key, process.env[key]] as const,
    );
    try {
      for (const key of polarSettings) delete process.env[key];
      // A default Stripe installation needs no Polar SDK credentials to read
      // retained billing; omitted Polar environment selects sandbox only.
      const defaults = await readBillingRelationships(sandbox.user.id, now);
      expect(defaults.subscription?.id).toBe(subscriptionId);
      expect(
        defaults.subscriptions
          .filter((row) => row.provider === "polar")
          .map((row) => row.id),
      ).toEqual([sandbox.state.id]);
      expect(
        defaults.managementTargets
          .filter((target) => target.provider === "polar")
          .map((target) => target.id)
          .sort(),
      ).toEqual(
        [
          `polar:subscription:${sandbox.state.id}`,
          `polar:lifetime:${sandboxLifetime.checkoutId}`,
        ].sort(),
      );
    } finally {
      for (const [key, value] of savedSettings) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    }
  } finally {
    if (originalEnvironment === undefined) delete process.env.POLAR_ENVIRONMENT;
    else process.env.POLAR_ENVIRONMENT = originalEnvironment;
    if (originalProvider === undefined) delete process.env.PAYMENT_PROVIDER;
    else process.env.PAYMENT_PROVIDER = originalProvider;
  }
});

test("subscription user, customer, organization, environment and initial checkout stay immutable", async () => {
  const fixture = await scenario("binding");
  const foreign = await buyer("foreign");
  const anotherCheckout = await checkout(fixture.user);
  const original = await PolarSubscriptionRepository.reconcile(
    fixture.state,
    funding(fixture.state),
    now,
  );
  for (const changed of [
    { userId: foreign.id },
    { customerId: randomUUID() },
    { organizationId: randomUUID() },
    { checkoutId: anotherCheckout.checkoutId },
    { environment: "production" },
  ]) {
    await expect(
      PolarSubscriptionRepository.reconcile(
        {
          ...fixture.state,
          ...changed,
          providerModifiedAt: at(1),
        } as PolarSubscriptionState,
        undefined,
        now,
      ),
    ).rejects.toThrow();
    expect(await persisted(fixture.state)).toEqual(original);
  }
  expect(
    await PolarSubscriptionRepository.findById(fixture.state.id, "production"),
  ).toBeNull();
  expect(
    (await PolarRepository.findCheckout(fixture.saved.checkoutId))
      ?.subscriptionId,
  ).toBe(fixture.state.id);
  const competingId = randomUUID();
  subscriptionIds.push(competingId);
  await expect(
    PolarSubscriptionRepository.reconcile(
      { ...fixture.state, id: competingId },
      undefined,
      now,
    ),
  ).rejects.toThrow();
  expect(await persisted(fixture.state)).toEqual(original);
  expect(
    await PolarSubscriptionRepository.findById(competingId, "sandbox"),
  ).toBeNull();
});

test("distinct concurrent lifecycle revisions cannot resurrect an ineligible subscription", async () => {
  const fixture = await scenario("lifecycle");
  await PolarSubscriptionRepository.reconcile(
    fixture.state,
    funding(fixture.state),
    now,
  );
  const terminal = {
    ...fixture.state,
    status: "canceled" as const,
    providerModifiedAt: at(-0.5),
    endedAt: at(-0.5),
  };
  await Promise.all([
    PolarSubscriptionRepository.reconcile(
      { ...fixture.state, providerModifiedAt: at(-1) },
      undefined,
      now,
    ),
    PolarSubscriptionRepository.reconcile(terminal, undefined, now),
    PolarSubscriptionRepository.reconcile(
      { ...fixture.state, providerModifiedAt: at(-0.75) },
      undefined,
      now,
    ),
  ]);
  let row = await persisted(fixture.state);
  expect(row.status).toBe("canceled");
  expect(row.providerModifiedAt).toEqual(terminal.providerModifiedAt);
  expect(isPolarSubscriptionEligible(row, now)).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription,
  ).toBeNull();
  await PolarSubscriptionRepository.reconcile(
    { ...fixture.state, providerModifiedAt: terminal.providerModifiedAt },
    undefined,
    now,
  );
  row = await persisted(fixture.state);
  expect(row.status).toBe("canceled");
  expect(isPolarSubscriptionEligible(row, now)).toBe(false);
  const recovered = await PolarSubscriptionRepository.reconcile(
    {
      ...fixture.state,
      providerModifiedAt: at(-0.25),
      endedAt: null,
    },
    undefined,
    now,
  );
  expect(recovered.status).toBe("active");
  expect(isPolarSubscriptionEligible(recovered, now)).toBe(true);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription?.id,
  ).toBe(fixture.state.id);
  for (const [index, status] of (
    ["unpaid", "incomplete_expired"] as const
  ).entries()) {
    const revision = new Date(now.getTime() + index * 2 + 1);
    await PolarSubscriptionRepository.reconcile(
      {
        ...fixture.state,
        status: status as PolarSubscriptionState["status"],
        providerModifiedAt: revision,
      },
      undefined,
      now,
    );
    for (const eligibleStatus of ["active", "trialing"] as const) {
      const denied = await PolarSubscriptionRepository.reconcile(
        {
          ...fixture.state,
          status: eligibleStatus,
          providerModifiedAt: revision,
          trialVerified: true,
          trialStart: at(-1),
          trialEnd: at(1),
        },
        undefined,
        now,
      );
      expect(denied.status).toBe(status);
      expect(isPolarSubscriptionEligible(denied, now)).toBe(false);
      expect(
        (await readBillingRelationships(fixture.user.id, now)).subscription,
      ).toBeNull();
    }
    const recoveredAgain = await PolarSubscriptionRepository.reconcile(
      {
        ...fixture.state,
        providerModifiedAt: new Date(revision.getTime() + 1),
      },
      undefined,
      now,
    );
    expect(recoveredAgain.status).toBe("active");
    expect(
      (await readBillingRelationships(fixture.user.id, now)).subscription?.id,
    ).toBe(fixture.state.id);
  }
});

test("annual funding shortens on monthly replacement and neither unpaid cycle nor old paid replay restores it", async () => {
  const annual = offer("yearly");
  const fixture = await scenario("shorter", annual);
  const annualFunding = funding(annual, at(-180), at(185));
  const initial = {
    ...fixture.state,
    currentPeriodStart: at(-180),
    currentPeriodEnd: at(185),
  };
  await PolarSubscriptionRepository.reconcile(initial, annualFunding, now);
  const monthly = offer("monthly");
  const monthlyFunding = funding(monthly, at(-10), at(20));
  // Arrival/order-created time cannot sort effective service coverage.
  monthlyFunding.orderCreatedAt = at(-3);
  const replacement = {
    ...initial,
    ...monthly,
    providerModifiedAt: at(-1),
    currentPeriodStart: at(-10),
    currentPeriodEnd: at(20),
  };
  await Promise.all([
    PolarSubscriptionRepository.reconcile(initial, annualFunding, now),
    PolarSubscriptionRepository.reconcile(replacement, monthlyFunding, now),
  ]);
  const row = await persisted(fixture.state);
  expect(funded(row)).toEqual({
    fundedFrom: monthlyFunding.from,
    fundedThrough: monthlyFunding.through,
    fundingOrderId: monthlyFunding.orderId,
    fundingItemId: monthlyFunding.itemId,
    fundingOrderCreatedAt: monthlyFunding.orderCreatedAt,
    fundingOffer: monthly,
  });
  expect(isPolarSubscriptionEligible(row, now)).toBe(true);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription?.id,
  ).toBe(fixture.state.id);
  const nextCycle = {
    ...replacement,
    providerModifiedAt: at(20),
    currentPeriodStart: at(20),
    currentPeriodEnd: at(50),
  };
  await PolarSubscriptionRepository.reconcile(nextCycle, undefined, at(20));
  let retained = await persisted(fixture.state);
  expect(funded(retained)).toEqual(funded(row));
  expect(isPolarSubscriptionEligible(retained, at(20))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(20))).subscription,
  ).toBeNull();
  await PolarSubscriptionRepository.reconcile(initial, annualFunding, at(21));
  retained = await persisted(fixture.state);
  expect(funded(retained)).toEqual(funded(row));
  expect(retained.billingPeriod).toBe("monthly");
  expect(isPolarSubscriptionEligible(retained, at(21))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(21))).subscription,
  ).toBeNull();
});

test("lifecycle and effective funding fences remain independent under distinct-event races", async () => {
  const fixture = await scenario("independent");
  const originalFunding = funding(fixture.state, at(-20), at(10));
  await PolarSubscriptionRepository.reconcile(
    fixture.state,
    originalFunding,
    now,
  );
  const newerLifecycle = {
    ...fixture.state,
    providerModifiedAt: at(-0.5),
    currentPeriodStart: at(-5),
    currentPeriodEnd: at(25),
  };
  const verifiedLaterFunding = funding(fixture.state, at(-5), at(25));
  await Promise.all([
    PolarSubscriptionRepository.reconcile(newerLifecycle, undefined, now),
    PolarSubscriptionRepository.reconcile(
      { ...fixture.state, providerModifiedAt: at(-1) },
      verifiedLaterFunding,
      now,
    ),
  ]);
  const row = await persisted(fixture.state);
  expect(row.providerModifiedAt).toEqual(newerLifecycle.providerModifiedAt);
  expect(row.fundingOrderId).toBe(verifiedLaterFunding.orderId);
  expect(row.fundedFrom).toEqual(verifiedLaterFunding.from);
  expect(row.fundedThrough).toEqual(verifiedLaterFunding.through);
  expect(isPolarSubscriptionEligible(row, now)).toBe(true);
  const terminal = {
    ...newerLifecycle,
    status: "canceled" as const,
    providerModifiedAt: at(-0.25),
    endedAt: at(-0.25),
  };
  await PolarSubscriptionRepository.reconcile(terminal, undefined, now);
  const newerFunding = funding(fixture.state, at(-1), at(29));
  const canceled = await PolarSubscriptionRepository.reconcile(
    newerLifecycle,
    newerFunding,
    now,
  );
  expect(canceled.status).toBe("canceled");
  expect(canceled.providerModifiedAt).toEqual(terminal.providerModifiedAt);
  expect(canceled.fundingOrderId).toBe(newerFunding.orderId);
  expect(isPolarSubscriptionEligible(canceled, now)).toBe(false);
  const canceledRelationships = await readBillingRelationships(
    fixture.user.id,
    now,
  );
  expect(canceledRelationships.subscription).toBeNull();
  expect(
    canceledRelationships.managementTargets.some(
      (target) => target.id === `polar:subscription:${fixture.state.id}`,
    ),
  ).toBe(true);
  const conflictingOffer = offer();
  const conflicting = await PolarSubscriptionRepository.reconcile(
    { ...fixture.state, ...conflictingOffer },
    funding(conflictingOffer, at(-0.5), at(29.5)),
    now,
  );
  expect(funded(conflicting)).toEqual(funded(canceled));
  expect(conflicting.reconciliationRequired).toBe(true);
  expect(conflicting.status).toBe("canceled");
});

test("overlapping monthly-to-annual coverage replaces while future, gap and equal-start ambiguity preserve current coverage", async () => {
  const fixture = await scenario("coverage");
  const original = await PolarSubscriptionRepository.reconcile(
    fixture.state,
    funding(fixture.state),
    now,
  );
  for (const candidate of [
    funding(fixture.state, at(1), at(31)),
    funding(fixture.state, original.fundedFrom!, at(21)),
  ]) {
    const row = await PolarSubscriptionRepository.reconcile(
      fixture.state,
      candidate,
      now,
    );
    expect(row.reconciliationRequired).toBe(true);
    expect(funded(row)).toEqual(funded(original));
    expect(isPolarSubscriptionEligible(row, now)).toBe(true);
  }
  const gap = await PolarSubscriptionRepository.reconcile(
    fixture.state,
    funding(fixture.state, at(21), at(51)),
    at(30),
  );
  expect(gap.reconciliationRequired).toBe(true);
  expect(funded(gap)).toEqual(funded(original));
  expect(isPolarSubscriptionEligible(gap, at(30))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(30))).subscription,
  ).toBeNull();
  const annual = offer("yearly");
  const candidate = funding(annual, at(-1), at(364));
  const row = await PolarSubscriptionRepository.reconcile(
    {
      ...fixture.state,
      ...annual,
      providerModifiedAt: at(-0.5),
      currentPeriodStart: candidate.from,
      currentPeriodEnd: candidate.through,
    },
    candidate,
    now,
  );
  expect(row.fundingOrderId).toBe(candidate.orderId);
  expect(row.fundedThrough).toEqual(candidate.through);
  expect(row.reconciliationRequired).toBe(false);
  expect(isPolarSubscriptionEligible(row, at(363))).toBe(true);
  expect(isPolarSubscriptionEligible(row, at(364))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(363))).subscription?.id,
  ).toBe(fixture.state.id);
  expect(
    (await readBillingRelationships(fixture.user.id, at(364))).subscription,
  ).toBeNull();
  const replay = await PolarSubscriptionRepository.reconcile(
    {
      ...fixture.state,
      ...annual,
      providerModifiedAt: at(-0.5),
      currentPeriodStart: candidate.from,
      currentPeriodEnd: candidate.through,
    },
    candidate,
    now,
  );
  expect(funded(replay)).toEqual(funded(row));
});

test("only current verified trial or funded active coverage grants and known ends cap both", async () => {
  const fixture = await scenario("trial");
  const trial = {
    ...fixture.state,
    status: "trialing" as const,
    trialStart: at(-3),
    trialEnd: at(4),
  };
  let row = await PolarSubscriptionRepository.reconcile(trial, undefined, now);
  expect(row.fundedFrom).toBeNull();
  expect(isPolarSubscriptionEligible(row, now)).toBe(false);
  row = await PolarSubscriptionRepository.reconcile(
    { ...trial, trialVerified: true, providerModifiedAt: at(-1) },
    undefined,
    now,
  );
  expect(row.fundingOrderId).toBeNull();
  expect(isPolarSubscriptionEligible(row, at(-4))).toBe(false);
  expect(isPolarSubscriptionEligible(row, now)).toBe(true);
  expect(isPolarSubscriptionEligible(row, at(4))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription?.id,
  ).toBe(fixture.state.id);
  row = await PolarSubscriptionRepository.reconcile(
    {
      ...trial,
      trialVerified: true,
      providerModifiedAt: at(-0.75),
      endsAt: at(2),
      cancelAtPeriodEnd: true,
    },
    undefined,
    now,
  );
  expect(isPolarSubscriptionEligible(row, at(1))).toBe(true);
  expect(isPolarSubscriptionEligible(row, at(2))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(1))).subscription?.id,
  ).toBe(fixture.state.id);
  expect(
    (await readBillingRelationships(fixture.user.id, at(2))).subscription,
  ).toBeNull();
  row = await PolarSubscriptionRepository.reconcile(
    {
      ...fixture.state,
      providerModifiedAt: at(-0.5),
      endsAt: at(2),
      cancelAtPeriodEnd: true,
    },
    funding(fixture.state),
    now,
  );
  expect(isPolarSubscriptionEligible(row, at(1))).toBe(true);
  expect(isPolarSubscriptionEligible(row, at(2))).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, at(1))).subscription?.id,
  ).toBe(fixture.state.id);
  expect(
    (await readBillingRelationships(fixture.user.id, at(2))).subscription,
  ).toBeNull();
  row = await PolarSubscriptionRepository.reconcile(
    {
      ...fixture.state,
      providerModifiedAt: at(-0.25),
      endedAt: at(-0.25),
    },
    undefined,
    now,
  );
  expect(isPolarSubscriptionEligible(row, now)).toBe(false);
  expect(
    (await readBillingRelationships(fixture.user.id, now)).subscription,
  ).toBeNull();
  for (const [index, status] of [
    "past_due",
    "unpaid",
    "paused",
    "incomplete",
    "incomplete_expired",
  ].entries()) {
    row = await PolarSubscriptionRepository.reconcile(
      {
        ...fixture.state,
        status: status as PolarSubscriptionState["status"],
        providerModifiedAt: new Date(now.getTime() + index),
      },
      undefined,
      now,
    );
    expect(isPolarSubscriptionEligible(row, now)).toBe(false);
  }
});

test("bounded settled renewals retain intervening coverage and persist only the final effective interval", async () => {
  const sequence = await renewalSequence("contiguous");
  expect(
    (await readBillingRelationships(sequence.user.id, now)).subscription,
  ).toBeNull();
  const row = await PolarSubscriptionRepository.reconcile(
    sequence.state,
    [sequence.current, sequence.intermediate, sequence.current],
    now,
  );
  expect(funded(row)).toEqual({
    fundedFrom: sequence.current.from,
    fundedThrough: sequence.current.through,
    fundingOrderId: sequence.current.orderId,
    fundingItemId: sequence.current.itemId,
    fundingOrderCreatedAt: sequence.current.orderCreatedAt,
    fundingOffer: sequence.current.offer,
  });
  expect(row.reconciliationRequired).toBe(false);
  expect((await persisted(sequence.state)).fundedFrom).not.toEqual(
    sequence.intermediate.from,
  );
  expect(
    (await readBillingRelationships(sequence.user.id, now)).subscription?.id,
  ).toBe(sequence.state.id);
  expect(
    (await readBillingRelationships(sequence.user.id, sequence.current.through))
      .subscription,
  ).toBeNull();

  const excessive = Array.from({ length: 13 }, (_, index) =>
    funding(sequence.state, at(-60 + index), at(-59 + index)),
  );
  await expect(
    PolarSubscriptionRepository.reconcile(sequence.state, excessive, now),
  ).rejects.toThrow("Polar funding evidence exceeds reconciliation bound.");
  expect(await persisted(sequence.state)).toEqual(row);
});

test("bounded renewal evidence cannot skip a gap, grant a future period or choose an equal-start conflict", async () => {
  const missing = await renewalSequence("missing-period");
  const missingRow = await PolarSubscriptionRepository.reconcile(
    missing.state,
    [missing.current],
    now,
  );
  expect(funded(missingRow)).toEqual(funded(missing.original));
  expect(missingRow.reconciliationRequired).toBe(true);
  expect(
    (await readBillingRelationships(missing.user.id, now)).subscription,
  ).toBeNull();

  const future = await renewalSequence("future-period");
  const futureFunding = funding(future.state, at(1), at(31));
  const futureRow = await PolarSubscriptionRepository.reconcile(
    future.state,
    [futureFunding, future.current, future.intermediate],
    now,
  );
  expect(futureRow.fundingOrderId).toBe(future.current.orderId);
  expect(futureRow.fundedFrom).toEqual(future.current.from);
  expect(futureRow.fundedThrough).toEqual(future.current.through);
  expect(futureRow.reconciliationRequired).toBe(true);
  expect(
    (await readBillingRelationships(future.user.id, now)).subscription?.id,
  ).toBe(future.state.id);
  expect(
    (await readBillingRelationships(future.user.id, future.current.through))
      .subscription,
  ).toBeNull();

  const conflict = await renewalSequence("conflicting-period");
  const conflictingCurrent = funding(
    conflict.state,
    conflict.current.from,
    at(2),
  );
  const conflictRow = await PolarSubscriptionRepository.reconcile(
    conflict.state,
    [conflict.current, conflict.intermediate, conflictingCurrent],
    now,
  );
  expect(conflictRow.fundingOrderId).toBe(conflict.intermediate.orderId);
  expect(conflictRow.fundedFrom).toEqual(conflict.intermediate.from);
  expect(conflictRow.fundedThrough).toEqual(conflict.intermediate.through);
  expect(conflictRow.reconciliationRequired).toBe(true);
  expect(
    (await readBillingRelationships(conflict.user.id, now)).subscription,
  ).toBeNull();
});

test("current subscription service recovers a bounded paid suffix in truncated history without bridging gaps or conflicts", async () => {
  let provider: unknown;
  const originalProductIds = new Map(
    [
      "POLAR_STARTER_PRODUCT_ID_MONTHLY",
      "POLAR_PRO_PRODUCT_ID_MONTHLY",
      "POLAR_PRO_PRODUCT_ID_YEARLY",
    ].map((key) => [key, process.env[key]] as const),
  );
  type CatalogDefinition = {
    recurring_interval: "month" | "year";
    recurring_interval_count: number;
    prices: {
      amount_type: string;
      price_amount: number;
      price_currency: string;
    }[];
  };
  const [starterMonthly, proMonthly, proYearly] = await Promise.all(
    ["starter-monthly", "pro-monthly", "pro-yearly"].map(
      async (name) =>
        JSON.parse(
          await readFile(
            new URL(
              `../../supabase/polar/subscriptions/${name}.json`,
              import.meta.url,
            ),
            "utf8",
          ),
        ) as CatalogDefinition,
    ),
  );
  const sourceOffer = (
    tierId: string,
    billingPeriod: "monthly" | "yearly",
    definition: CatalogDefinition,
  ): PolarRecurringOffer => ({
    ...offer(billingPeriod),
    tierId,
    catalogAmount: definition.prices[0].price_amount,
    currency: definition.prices[0].price_currency,
  });
  // Control only the external provider boundary. Verification, reconciliation,
  // transactions and canonical eligibility remain their production owners.
  mock.module("@/lib/polar/client", () => ({ getPolar: () => provider }));
  const { reconcilePolarSubscription } = await import(
    "../../src/services/billing/polar-subscriptions"
  );
  const { getPolarSubscriptionProductId } = await import(
    "../../src/config/payments"
  );
  const { polarSubscriptionSchema, verifyPolarFunding } = await import(
    "../../src/services/billing/polar-subscription-evidence"
  );
  try {
    for (const variant of [
      "complete",
      "truncated",
      "unanchored",
      "gap",
      "future",
      "conflict",
      "cross-offer",
      "cross-offer-gap",
      "cross-offer-unknown",
      "configured-bridge",
      "configured-bridge-discounted",
      "unmapped-bridge",
      "configured-bridge-wrong-org",
      "configured-bridge-wrong-cadence",
      "configured-bridge-wrong-price",
    ] as const) {
      const configuredBridge =
        variant.startsWith("configured-bridge") ||
        variant === "unmapped-bridge";
      const invalidCatalog = variant.startsWith("configured-bridge-wrong-");
      const initialOffer = configuredBridge
        ? sourceOffer("tier-starter", "monthly", starterMonthly)
        : offer();
      const sequence = await renewalSequence(
        `service-renewals-${variant}`,
        initialOffer,
      );
      const crossOffer = variant.startsWith("cross-offer") || configuredBridge;
      const current = crossOffer
        ? funding(
            configuredBridge
              ? sourceOffer("tier-pro", "yearly", proYearly)
              : offer("yearly"),
            at(-45),
            at(320),
          )
        : sequence.current;
      const approved = current.offer;
      if (crossOffer)
        process.env.POLAR_PRO_PRODUCT_ID_YEARLY = approved.productId;
      const replacementOrders = new Set(crossOffer ? [current.orderId] : []);
      const fullyDiscounted = (candidate: PolarFundingCandidate) =>
        variant === "configured-bridge-discounted" &&
        candidate.offer.tierId === "tier-pro" &&
        candidate.offer.billingPeriod === "monthly";
      const order = (candidate: PolarFundingCandidate, initial = false) => ({
        id: candidate.orderId,
        subscription_id: sequence.state.id,
        checkout_id: initial ? sequence.saved.checkoutId : null,
        customer_id: sequence.state.customerId,
        product_id: candidate.offer.productId,
        created_at: candidate.orderCreatedAt.toISOString(),
        billing_reason: initial
          ? "subscription_create"
          : replacementOrders.has(candidate.orderId)
            ? "subscription_update"
            : "subscription_cycle",
        paid: true,
        status: "paid",
        currency: candidate.offer.currency,
        subtotal_amount: candidate.offer.catalogAmount,
        discount_amount: fullyDiscounted(candidate)
          ? candidate.offer.catalogAmount
          : 0,
        net_amount: fullyDiscounted(candidate)
          ? 0
          : candidate.offer.catalogAmount,
        tax_amount: 0,
        total_amount: fullyDiscounted(candidate)
          ? 0
          : candidate.offer.catalogAmount,
        customer: {
          id: sequence.state.customerId,
          organization_id: sequence.state.organizationId,
        },
        items: [
          {
            id: candidate.itemId,
            product_price_id: candidate.offer.priceId,
            proration: replacementOrders.has(candidate.orderId),
            amount: candidate.offer.catalogAmount,
            tax_amount: 0,
            start_timestamp: candidate.from.toISOString(),
            end_timestamp: candidate.through.toISOString(),
          },
        ],
      });
      const subscription = {
        id: sequence.state.id,
        checkout_id: sequence.saved.checkoutId,
        customer_id: sequence.state.customerId,
        product_id: approved.productId,
        created_at: sequence.prior.from.toISOString(),
        modified_at: now.toISOString(),
        status: "active",
        amount: approved.catalogAmount,
        currency: approved.currency,
        recurring_interval:
          approved.billingPeriod === "monthly" ? "month" : "year",
        recurring_interval_count: 1,
        current_period_start: current.from.toISOString(),
        current_period_end: current.through.toISOString(),
        trial_start: null,
        trial_end: null,
        cancel_at_period_end: false,
        ends_at: null,
        ended_at: null,
        customer: {
          id: sequence.state.customerId,
          organization_id: sequence.state.organizationId,
          external_id: sequence.user.id,
        },
        product: {
          id: approved.productId,
          organization_id: sequence.state.organizationId,
          name: "Approved recurring offer",
          description: null,
          is_recurring: true,
          is_archived: false,
          recurring_interval:
            approved.billingPeriod === "monthly" ? "month" : "year",
          recurring_interval_count: 1,
        },
        prices: [
          {
            id: approved.priceId,
            product_id: approved.productId,
            source: "catalog",
            amount_type: "fixed",
            price_currency: approved.currency,
            price_amount: approved.catalogAmount,
            is_archived: false,
          },
        ],
      };
      const future = funding(sequence.state, at(1), at(31));
      const conflict = funding(sequence.state, sequence.current.from, at(2));
      const intermediate = configuredBridge
        ? funding(
            sourceOffer("tier-pro", "monthly", proMonthly),
            sequence.intermediate.from,
            sequence.intermediate.through,
          )
        : variant === "cross-offer-unknown"
          ? funding(
              offer(),
              sequence.intermediate.from,
              sequence.intermediate.through,
            )
          : sequence.intermediate;
      const intermediateProduct = {
        id: intermediate.offer.productId,
        organization_id: sequence.state.organizationId,
        name: "Configured monthly offer",
        description: null,
        is_recurring: true,
        is_archived: false,
        recurring_interval: proMonthly.recurring_interval,
        recurring_interval_count: proMonthly.recurring_interval_count,
        prices: [
          {
            id: intermediate.offer.priceId,
            product_id: intermediate.offer.productId,
            source: "catalog",
            amount_type: proMonthly.prices[0].amount_type,
            price_currency: intermediate.offer.currency,
            price_amount: intermediate.offer.catalogAmount,
            is_archived: false,
          },
        ],
      };
      if (configuredBridge) {
        replacementOrders.add(intermediate.orderId);
        process.env.POLAR_STARTER_PRODUCT_ID_MONTHLY = sequence.state.productId;
        if (variant !== "unmapped-bridge")
          process.env.POLAR_PRO_PRODUCT_ID_MONTHLY =
            intermediate.offer.productId;
        else delete process.env.POLAR_PRO_PRODUCT_ID_MONTHLY;
        expect(getPolarSubscriptionProductId("tier-starter", "monthly")).toBe(
          sequence.state.productId,
        );
        expect(getPolarSubscriptionProductId("tier-pro", "yearly")).toBe(
          current.offer.productId,
        );
        if (variant !== "unmapped-bridge")
          expect(getPolarSubscriptionProductId("tier-pro", "monthly")).toBe(
            intermediate.offer.productId,
          );
        else
          expect(() =>
            getPolarSubscriptionProductId("tier-pro", "monthly"),
          ).toThrow();
        const middleSnapshot = polarSubscriptionSchema.parse({
          ...subscription,
          product_id: intermediate.offer.productId,
          amount: intermediate.offer.catalogAmount,
          recurring_interval: "month",
          current_period_start: intermediate.from.toISOString(),
          current_period_end: intermediate.through.toISOString(),
          product: intermediateProduct,
          prices: intermediateProduct.prices,
        });
        const saved = await PolarRepository.findCheckout(
          sequence.saved.checkoutId,
        );
        if (!saved) throw new Error("Expected saved checkout.");
        expect(
          verifyPolarFunding(
            order(intermediate),
            middleSnapshot,
            intermediate.offer,
            saved,
          )?.orderId,
        ).toBe(intermediate.orderId);
      }
      const suffix = [
        current,
        ...(variant === "gap" || variant === "cross-offer-gap"
          ? []
          : [intermediate]),
        ...(variant === "future" ? [future] : []),
        ...(variant === "conflict" ? [conflict] : []),
      ];
      // The recent page contains the stored source and the needed paid suffix,
      // while older omitted history makes the global count exceed the page bound.
      const discovered =
        variant === "complete" || crossOffer
          ? [...suffix, ...(crossOffer ? [sequence.prior] : [])]
          : [
              ...suffix,
              sequence.prior,
              ...Array.from({ length: 9 - suffix.length }, (_, index) => {
                const candidate = funding(
                  sequence.state,
                  at(-330 + index * 30),
                  at(-300 + index * 30),
                );
                candidate.orderCreatedAt = candidate.from;
                return candidate;
              }),
            ];
      const currentProduct = {
        ...subscription.product,
        prices: subscription.prices,
      };
      const productReads: string[] = [];
      const checkoutReads: string[] = [];
      provider = {
        // Order-triggered reconciliation rereads the saved purchase checkout.
        checkouts: {
          get: async (id: string) => {
            checkoutReads.push(id);
            expect(id).toBe(sequence.saved.checkoutId);
            return {
              id,
              status: "succeeded",
              subscription_id: sequence.state.id,
              customer_id: sequence.state.customerId,
              organization_id: sequence.saved.organizationId,
              product_id: sequence.saved.productId,
              product_price_id: sequence.saved.priceId,
              external_customer_id: sequence.saved.userId,
              metadata: {},
            };
          },
        },
        products: {
          get: async (id: string) => {
            productReads.push(id);
            if (id === intermediate.offer.productId) {
              if (variant === "configured-bridge-wrong-org")
                return {
                  ...intermediateProduct,
                  organization_id: randomUUID(),
                };
              if (variant === "configured-bridge-wrong-cadence")
                return { ...intermediateProduct, recurring_interval: "year" };
              if (variant === "configured-bridge-wrong-price")
                return {
                  ...intermediateProduct,
                  prices: [
                    {
                      ...intermediateProduct.prices[0],
                      product_id: randomUUID(),
                    },
                  ],
                };
              return intermediateProduct;
            }
            if (id === current.offer.productId) return currentProduct;
            throw new Error("Requested controlled product is unavailable.");
          },
        },
        subscriptions: {
          get: async (id: string) => {
            expect(id).toBe(sequence.state.id);
            return subscription;
          },
        },
        orders: {
          list: async (input: {
            subscription_id: string;
            product_id?: string;
            limit: number;
          }) => {
            const supplied = discovered.map((candidate) =>
              order(candidate, candidate === sequence.prior),
            );
            // Trial-shaped paid zero orders have no fixed-price identity or
            // service interval and cannot require an archived catalog lookup.
            const irrelevantZero = {
              ...order(intermediate),
              id: randomUUID(),
              subtotal_amount: 0,
              discount_amount: 0,
              net_amount: 0,
              total_amount: 0,
              items: [
                {
                  ...order(intermediate).items[0],
                  id: randomUUID(),
                  product_price_id: null,
                  amount: 0,
                  start_timestamp: null,
                  end_timestamp: null,
                },
              ],
            };
            const items = [
              ...supplied,
              ...(variant === "configured-bridge" &&
              intermediateProduct.is_archived
                ? [irrelevantZero]
                : []),
            ]
              .filter(
                (value) =>
                  value.subscription_id === input.subscription_id &&
                  (!input.product_id || value.product_id === input.product_id),
              )
              .sort((a, b) => b.created_at.localeCompare(a.created_at));
            return {
              items: items.slice(0, input.limit),
              pagination: {
                total_count:
                  variant === "complete" || crossOffer ? items.length : 13,
              },
            };
          },
          get: async (id: string) => {
            const candidate = [sequence.prior, ...discovered].find(
              (value) => value.orderId === id,
            );
            if (!candidate)
              throw new Error("Requested controlled order is unavailable.");
            return order(
              candidate,
              candidate.orderId === sequence.prior.orderId,
            );
          },
        },
      };
      if (invalidCatalog) {
        await expect(
          reconcilePolarSubscription(
            sequence.state.id,
            "order.paid",
            order(current) as never,
          ),
        ).rejects.toThrow();
        expect(productReads).toEqual([intermediate.offer.productId]);
        expect(checkoutReads).toEqual([sequence.saved.checkoutId]);
        expect(funded(await persisted(sequence.state))).toEqual(
          funded(sequence.original),
        );
        expect(
          (await readBillingRelationships(sequence.user.id, now)).subscription,
        ).toBeNull();
        expect(
          await findLifetimePurchaseByUserId(
            sequence.user.id,
          ),
        ).toBeNull();
        continue;
      }
      const row = await reconcilePolarSubscription(
        sequence.state.id,
        variant === "complete" || variant === "unanchored"
          ? "subscription.cycled"
          : "order.paid",
        variant === "complete" || variant === "unanchored"
          ? undefined
          : (order(current) as never),
      );
      expect(checkoutReads).toEqual(
        variant === "complete" || variant === "unanchored"
          ? []
          : [sequence.saved.checkoutId],
      );
      const missingCoverage =
        variant === "gap" ||
        variant === "unanchored" ||
        variant === "cross-offer-gap" ||
        variant === "cross-offer-unknown" ||
        variant === "unmapped-bridge";
      const quarantined = missingCoverage || variant === "conflict";
      const expected = missingCoverage
        ? sequence.prior
        : variant === "conflict"
          ? sequence.intermediate
          : current;
      expect(row.fundingOrderId).toBe(expected.orderId);
      expect(row.fundedFrom).toEqual(expected.from);
      expect(row.fundedThrough).toEqual(expected.through);
      expect(row.fundingOffer).toEqual(expected.offer);
      if (quarantined) expect(row.reconciliationRequired).toBe(true);
      else if (variant !== "future")
        expect(row.reconciliationRequired).toBe(false);
      expect((await persisted(sequence.state)).fundingItemId).toBe(
        expected.itemId,
      );
      expect(
        (await readBillingRelationships(sequence.user.id, now)).subscription
          ?.id,
      ).toBe(quarantined ? undefined : sequence.state.id);
      expect(
        (await readBillingRelationships(sequence.user.id, expected.through))
          .subscription,
      ).toBeNull();
      expect(
        await findLifetimePurchaseByUserId(sequence.user.id),
      ).toBeNull();
      if (variant === "configured-bridge-discounted")
        expect(productReads).toEqual([intermediate.offer.productId]);
      if (variant === "configured-bridge") {
        expect(productReads).toEqual([intermediate.offer.productId]);
        const lateMiddle = await reconcilePolarSubscription(
          sequence.state.id,
          "order.paid",
          order(intermediate) as never,
        );
        expect(funded(lateMiddle)).toEqual(funded(row));
        // Once C is funded, an older unmatched B cannot advance the interval
        // and must not require the historical catalog to remain purchasable.
        expect(productReads).toEqual([intermediate.offer.productId]);
        expect(
          (await readBillingRelationships(sequence.user.id, now)).subscription
            ?.id,
        ).toBe(sequence.state.id);
        intermediateProduct.is_archived = true;
      }
      if (variant === "unmapped-bridge") expect(productReads).toEqual([]);
      if (variant === "cross-offer" || variant === "configured-bridge") {
        const lateOldOffer = await reconcilePolarSubscription(
          sequence.state.id,
          "order.paid",
          order(sequence.intermediate) as never,
        );
        expect(funded(lateOldOffer)).toEqual(funded(row));
        expect(
          (await readBillingRelationships(sequence.user.id, now)).subscription
            ?.id,
        ).toBe(sequence.state.id);

        const shorter = funding(sequence.state, at(-1), at(29));
        replacementOrders.add(shorter.orderId);
        discovered.push(shorter);
        Object.assign(subscription, {
          product_id: shorter.offer.productId,
          amount: shorter.offer.catalogAmount,
          currency: shorter.offer.currency,
          recurring_interval: "month",
          current_period_start: shorter.from.toISOString(),
          current_period_end: shorter.through.toISOString(),
          modified_at: new Date(now.getTime() + 1).toISOString(),
          product: {
            ...subscription.product,
            id: shorter.offer.productId,
            recurring_interval: "month",
          },
          prices: [
            {
              ...subscription.prices[0],
              id: shorter.offer.priceId,
              product_id: shorter.offer.productId,
              price_amount: shorter.offer.catalogAmount,
              price_currency: shorter.offer.currency,
            },
          ],
        });
        const shortened = await reconcilePolarSubscription(
          sequence.state.id,
          "order.paid",
          order(shorter) as never,
        );
        expect(shortened.fundingOrderId).toBe(shorter.orderId);
        expect(shortened.fundingOffer).toEqual(shorter.offer);
        expect(shortened.fundedFrom).toEqual(shorter.from);
        expect(shortened.fundedThrough).toEqual(shorter.through);
        expect(
          (await readBillingRelationships(sequence.user.id, now)).subscription
            ?.id,
        ).toBe(sequence.state.id);

        // A prospective unpaid cycle and the old settled annual order cannot
        // restore the annual end after a paid monthly replacement shortens it.
        subscription.current_period_start = shorter.through.toISOString();
        subscription.current_period_end = at(59).toISOString();
        subscription.modified_at = new Date(now.getTime() + 2).toISOString();
        const unpaidCycle = await reconcilePolarSubscription(
          sequence.state.id,
          "subscription.updated",
        );
        expect(funded(unpaidCycle)).toEqual(funded(shortened));
        const annualReplay = await reconcilePolarSubscription(
          sequence.state.id,
          "order.paid",
          order(current) as never,
        );
        expect(funded(annualReplay)).toEqual(funded(shortened));
        expect(
          (await readBillingRelationships(sequence.user.id, shorter.through))
            .subscription,
        ).toBeNull();
        if (variant === "configured-bridge")
          expect(productReads).toEqual([intermediate.offer.productId]);
      }
    }
  } finally {
    for (const [key, value] of originalProductIds) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("additive subscription migration preserves retained lifetime and Stripe readers", async () => {
  const db = database();
  const user = await buyer("migration");
  const retained = await checkout(user, offer(), {
    purpose: "lifetime",
    billingPeriod: null,
  });
  await PolarRepository.recordPurchase({
    checkoutId: retained.checkoutId,
    orderId: randomUUID(),
    customerId: randomUUID(),
    userId: user.id,
    email: user.email,
    purchasedAt: at(-60),
  });
  const productId = `prod_polar_subscriptions_${runId}`;
  const priceId = `price_polar_subscriptions_${runId}`;
  const subscriptionId = `sub_polar_subscriptions_${runId}`;
  stripeProducts.push(productId);
  stripePrices.push(priceId);
  stripeSubscriptions.push(subscriptionId);
  await BillingRepository.upsertProduct({ id: productId, active: true });
  await BillingRepository.upsertPrice({
    id: priceId,
    active: true,
    productId,
    currency: "usd",
    type: "recurring",
    interval: "month",
    unitAmount: 23456,
  });
  await BillingRepository.upsertCustomer({
    userId: user.id,
    stripeCustomerId: `cus_polar_subscriptions_${runId}`,
  });
  await BillingRepository.upsertSubscription({
    id: subscriptionId,
    userId: user.id,
    status: "active",
    priceId,
    created: at(-60),
    currentPeriodStart: at(-10),
    currentPeriodEnd: at(20),
  });
  const lifetime = await findLifetimePurchaseByUserId(
    user.id,
  );
  const subscription = await BillingRepository.findActiveSubscriptionByUserId(
    user.id,
  );
  const customer = await BillingRepository.findCustomerByUserId(user.id);
  const relationships = await readBillingRelationships(user.id, now);
  const retainedRow = await PolarRepository.findCheckout(retained.checkoutId);
  const snapshots =
    await db`select 'products' as kind, to_jsonb(r) as row from public.products r where id = ${productId}
    union all select 'prices', to_jsonb(r) from public.prices r where id = ${priceId}
    union all select 'customers', to_jsonb(r) from public.customers r where user_id = ${user.id}
    union all select 'subscriptions', to_jsonb(r) from public.subscriptions r where id = ${subscriptionId}`;
  const migration = await readFile(
    new URL(
      "../../supabase/migrations/20261020134842_polar_subscriptions.sql",
      import.meta.url,
    ),
    "utf8",
  );
  const originalDb = globalThis.__coremvpDb;
  if (!originalDb) throw new Error("Repository database has not initialized.");
  const savedSchema = `subscription_saved_${runId.replaceAll("-", "")}`;
  class RollbackProof extends Error {}
  let verified = false;
  try {
    await originalDb.transaction(async (tx) => {
      await tx.execute(query.raw(`create schema ${savedSchema}`));
      await tx.execute(
        query.raw(
          `alter table public.polar_subscriptions set schema ${savedSchema}`,
        ),
      );
      await tx.execute(
        query.raw(
          "alter table public.polar_checkouts drop constraint polar_checkouts_purpose_check, drop column purpose, drop column billing_period, drop column subscription_id",
        ),
      );
      await tx.execute(query.raw(migration));
      globalThis.__coremvpDb = tx;
      try {
        expect(await PolarRepository.findCheckout(retained.checkoutId)).toEqual(
          retainedRow,
        );
        expect(
          await findLifetimePurchaseByUserId(user.id),
        ).toEqual(lifetime);
        expect(
          await BillingRepository.findActiveSubscriptionByUserId(user.id),
        ).toEqual(subscription);
        expect(await BillingRepository.findCustomerByUserId(user.id)).toEqual(
          customer,
        );
        expect(await readBillingRelationships(user.id, now)).toEqual(
          relationships,
        );
        const after =
          await tx.execute(query`select 'products' as kind, to_jsonb(r) as row from public.products r where id = ${productId}
          union all select 'prices', to_jsonb(r) from public.prices r where id = ${priceId}
          union all select 'customers', to_jsonb(r) from public.customers r where user_id = ${user.id}
          union all select 'subscriptions', to_jsonb(r) from public.subscriptions r where id = ${subscriptionId}`);
        expect([...after]).toEqual([...snapshots]);
        expect(
          (
            await tx.execute(
              query`select relrowsecurity from pg_class where oid = 'public.polar_subscriptions'::regclass`,
            )
          )[0]?.relrowsecurity,
        ).toBe(true);
        const approved = offer();
        const pending = await checkout(user, approved);
        const state: PolarSubscriptionState = {
          id: randomUUID(),
          checkoutId: pending.checkoutId,
          userId: user.id,
          customerId: randomUUID(),
          environment: "sandbox",
          organizationId: pending.organizationId,
          ...approved,
          status: "active",
          providerModifiedAt: at(-1),
          currentPeriodStart: at(-10),
          currentPeriodEnd: at(20),
        };
        subscriptionIds.push(state.id);
        expect(
          (await PolarSubscriptionRepository.reconcile(state, undefined, now))
            .fundedThrough,
        ).toBeNull();
        const upgraded = await readBillingRelationships(user.id, now);
        expect(upgraded.subscription?.id).toBe(subscriptionId);
        expect(
          upgraded.subscriptions.find((row) => row.id === state.id)?.eligible,
        ).toBe(false);
        verified = true;
      } finally {
        globalThis.__coremvpDb = originalDb;
      }
      throw new RollbackProof();
    });
  } catch (error) {
    if (!(error instanceof RollbackProof)) throw error;
  } finally {
    globalThis.__coremvpDb = originalDb;
  }
  expect(verified).toBe(true);
  expect(
    (await db`select to_regnamespace(${savedSchema}) as name`)[0]?.name,
  ).toBeNull();
  expect(await findLifetimePurchaseByUserId(user.id)).toEqual(
    lifetime,
  );
  expect(
    await BillingRepository.findActiveSubscriptionByUserId(user.id),
  ).toEqual(subscription);
});
