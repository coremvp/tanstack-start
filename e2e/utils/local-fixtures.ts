import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import type { APIRequestContext } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import postgres from 'postgres';

export function localUrl(name: string) {
  const value = process.env[name];
  if (!value || !['localhost', '127.0.0.1', '[::1]'].includes(new URL(value).hostname)) {
    throw new Error(`Local E2E requires a loopback ${name}.`);
  }
  return value;
}

export function localSupabase() {
  const url = localUrl('NEXT_PUBLIC_SUPABASE_URL');
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error('Local E2E requires SUPABASE_SECRET_KEY.');
  return createClient(url, key, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  });
}

export function localDatabase() {
  return postgres(localUrl('DATABASE_URL'), {
    connect_timeout: 10, max: 1, prepare: false,
  });
}

export async function createConfirmedLocalUser(email: string, password: string) {
  const { data, error } = await localSupabase().auth.admin.createUser({
    email, password, email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error('Unable to create confirmed local E2E user.');
  }
  return data.user;
}

export async function localAuthEmailExists(email: string) {
  const sql = localDatabase();
  try {
    const [row] = await sql`select exists(select 1 from auth.users where email=${email}) as present`;
    return Boolean(row.present);
  } finally { await sql.end(); }
}

export async function cleanupLocalAuthUser(userId: string, email: string, organizationId?: string) {
  const sql = localDatabase();
  let removedOrganizationId: string | undefined;
  try {
    await sql.begin(async transaction => {
      const users = await transaction`select id from auth.users where id=${userId} and email=${email}`;
      const organizations = await transaction`select id from public.organizations where owner_user_id=${userId} and kind='personal'`;
      if (users.length !== 1 || organizations.length > 1 ||
          (organizationId && organizations[0]?.id !== organizationId)) {
        throw new Error('Exact disposable Auth identity guard failed; retain records.');
      }
      removedOrganizationId = organizations[0]?.id;
      if (removedOrganizationId) {
        await transaction`delete from public.organizations where id=${removedOrganizationId} and owner_user_id=${userId} and kind='personal'`;
      }
      await transaction`delete from public.users where id=${userId}`;
      await transaction`delete from auth.users where id=${userId} and email=${email}`;
    });
    const users = await sql`select id from auth.users where id=${userId}`;
    const organizations = await sql`select id from public.organizations where owner_user_id=${userId} and kind='personal'`;
    if (users.length || organizations.length) throw new Error('Disposable Auth cleanup remains incomplete.');
    return { userId, email, organizationId: removedOrganizationId, absent: true };
  } finally { await sql.end(); }
}

export const localRuntimeContract = 'coremvp-tanstack-start-local-e2e-v1';

export function assertLocalRuntimeIdentity(body: unknown, checkoutRoot: string) {
  const expected = createHash('sha256').update(realpathSync(checkoutRoot)).digest('hex').slice(0, 16);
  if (!body || typeof body !== 'object' ||
      !('runtimeContract' in body) || body.runtimeContract !== localRuntimeContract ||
      !('checkoutId' in body) || body.checkoutId !== expected) {
    throw new Error('Local proof requires this TanStack Start checkout runtime; no Auth, database or provider work was started.');
  }
}

export async function assertLocalRuntime(request: APIRequestContext) {
  const response = await request.get('/api/health');
  if (!response.ok()) throw new Error('Local proof health check failed before effects.');
  assertLocalRuntimeIdentity(await response.json(), new URL('../..', import.meta.url).pathname);
}
