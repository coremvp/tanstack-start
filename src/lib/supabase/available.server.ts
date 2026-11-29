import '@tanstack/react-start/server-only';
import { getWorkerDatabaseUrl } from '@/lib/db/worker-database.node';
import { hasServerSupabaseConfig } from './config';

// Accounts need both the Supabase settings and a database connection.
export function hasServerAccounts(): boolean {
  if (!hasServerSupabaseConfig()) return false;
  if (!import.meta.env.CLOUDFLARE_WORKER) return Boolean(process.env.DATABASE_URL?.trim());
  try {
    return Boolean(getWorkerDatabaseUrl());
  } catch {
    return false;
  }
}
