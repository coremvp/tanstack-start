import '@tanstack/react-start/server-only';

import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { AsyncLocalStorage } from 'node:async_hooks';
import { getWorkerDatabaseUrl } from '@/lib/db/worker-database.node';

import * as schema from './models';

declare global {
  var __coremvpRequestDatabase: AsyncLocalStorage<RequestDatabase> | undefined;
  var __coremvpSql: ReturnType<typeof postgres> | undefined;
  var __coremvpDb: PostgresJsDatabase<typeof schema> | undefined;
}

type RequestDatabase = { client?: ReturnType<typeof postgres>; db?: PostgresJsDatabase<typeof schema> };
const requestDatabase = globalThis.__coremvpRequestDatabase ??= new AsyncLocalStorage<RequestDatabase>();

// Worker sockets belong to the request that opened them. Node deployments
// retain their process pool; Workers share a client only within one request.
export async function withRequestDatabase<T>(next: () => Promise<T>): Promise<T> {
  if (!import.meta.env.CLOUDFLARE_WORKER) return next();
  const context: RequestDatabase = {};
  try {
    return await requestDatabase.run(context, next);
  } finally {
    await context.client?.end({ timeout: 5 });
  }
}

const getDatabaseUrl = () => {
  const databaseUrl = process.env.DATABASE_URL;

  if (!databaseUrl) {
    throw new Error(
      'Missing DATABASE_URL. CoreMVP TanStack Start uses Postgres for app data.',
    );
  }

  return databaseUrl;
};

export const getDb = () => {
  const context = requestDatabase.getStore();
  if (import.meta.env.CLOUDFLARE_WORKER && !context) {
    throw new Error('Worker database access requires a request context.');
  }
  if (context) {
    if (!context.client) {
      context.client = postgres(getWorkerDatabaseUrl(), {
        max: 1,
        // Hyperdrive owns origin pooling. Retain prepared statements to avoid
        // parameter-discovery exchanges across pooled transactions.
        prepare: true,
        fetch_types: false,
      });
    }
    context.db ??= drizzle(context.client, { schema });
    return context.db;
  }
  const client =
    globalThis.__coremvpSql ??
    postgres(getDatabaseUrl(), {
      max: 5,
      prepare: false,
    });

  if (!globalThis.__coremvpSql) {
    globalThis.__coremvpSql = client;
  }

  const db =
    globalThis.__coremvpDb ??
    drizzle(client, {
      schema,
    });

  if (!globalThis.__coremvpDb) {
    globalThis.__coremvpDb = db;
  }

  return db;
};

export type DatabaseClient = ReturnType<typeof getDb>;
