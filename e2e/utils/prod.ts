import { type Page } from '@playwright/test';
import {
  createClient,
  type SupabaseClient,
  type User,
} from '@supabase/supabase-js';

import { fetchUserStatus, signIn, signUp } from './auth';

export const PROD_BASE_URL = process.env.TEST_BASE_URL || '';

export const PROD_E2E_AUTH_MODE =
  process.env.PROD_E2E_AUTH_MODE === 'signup' ? 'signup' : 'existing';

export const PROD_E2E_SUPABASE_URL =
  process.env.PROD_E2E_SUPABASE_URL ||
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  '';

export const PROD_E2E_SUPABASE_SECRET_KEY =
  process.env.SUPABASE_SECRET_KEY || '';

export const VERCEL_AUTOMATION_BYPASS_SECRET =
  process.env.VERCEL_AUTOMATION_BYPASS_SECRET ||
  process.env.VERCEL_PROTECTION_BYPASS_SECRET ||
  '';

function makeSignupEmail() {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `prod-${Date.now()}-${suffix}@coremvp.com`;
}

function makeSignupPassword() {
  const suffix = Math.random().toString(36).slice(2, 10);
  return `CoreMVPProd${suffix}Aa1!`;
}

export const PROD_E2E_EMAIL =
  process.env.PROD_E2E_EMAIL ||
  (PROD_E2E_AUTH_MODE === 'signup' ? makeSignupEmail() : '');
export const PROD_E2E_PASSWORD =
  process.env.PROD_E2E_PASSWORD ||
  (PROD_E2E_AUTH_MODE === 'signup' ? makeSignupPassword() : '');

export function requireProdCredentials() {
  if (!PROD_BASE_URL) {
    throw new Error(
      'Missing TEST_BASE_URL. Set it to your hosted TanStack Start app URL before running raw production E2E.',
    );
  }

  if (!PROD_E2E_EMAIL || !PROD_E2E_PASSWORD) {
    throw new Error(
      'Missing PROD_E2E_EMAIL or PROD_E2E_PASSWORD for hosted production E2E existing-user mode.',
    );
  }
}

export function requireProdSignupAdminEnv() {
  if (PROD_E2E_AUTH_MODE !== 'signup') return;

  if (!PROD_E2E_SUPABASE_URL || !PROD_E2E_SUPABASE_SECRET_KEY) {
    throw new Error(
      'Production Sign up mode requires PROD_E2E_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_URL plus local SUPABASE_SECRET_KEY so the UI-created test user can be confirmed when email confirmation is enabled.',
    );
  }
}

export async function signInProdUser(page: Page) {
  requireProdCredentials();

  await prepareProtectedPreviewAccess(page);
  await signIn(page, { email: PROD_E2E_EMAIL, password: PROD_E2E_PASSWORD });
}

let prodSupabaseAdminClient: SupabaseClient | null = null;

function createProdSupabaseAdminClient() {
  requireProdSignupAdminEnv();

  prodSupabaseAdminClient ??= createClient(
    PROD_E2E_SUPABASE_URL,
    PROD_E2E_SUPABASE_SECRET_KEY,
    {
      auth: {
        autoRefreshToken: false,
        detectSessionInUrl: false,
        persistSession: false,
      },
    },
  );

  return prodSupabaseAdminClient;
}

async function findSupabaseProdUserByEmail() {
  requireProdCredentials();
  requireProdSignupAdminEnv();

  const supabase = createProdSupabaseAdminClient();
  const needle = PROD_E2E_EMAIL.toLowerCase();

  for (let page = 1; page <= 10; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({
      page,
      perPage: 100,
    });

    if (error) {
      throw new Error(
        `Failed to inspect Supabase Auth users through the Admin API: ${error.message}`,
      );
    }

    const users = data.users;
    const user = users.find((item) => item.email?.toLowerCase() === needle);
    if (user) return user;
    if (users.length < 100) break;
  }

  throw new Error(
    'Hosted signup submitted successfully, but the created Supabase user could not be found by email for local test confirmation.',
  );
}

async function confirmSupabaseProdUser(user: User) {
  if (user.confirmed_at || user.email_confirmed_at) {
    return 'already-confirmed';
  }

  const supabase = createProdSupabaseAdminClient();
  const { error } = await supabase.auth.admin.updateUserById(user.id, {
    email_confirm: true,
  });

  if (!error) {
    return 'confirmed-by-e2e';
  }

  throw new Error(
    `Failed to confirm the UI-created Supabase test user through the Admin API: ${error.message}`,
  );
}

export async function signUpProdUser(page: Page) {
  requireProdCredentials();

  // Sign up mode proves the hosted product UI can create a user. If production
  // Supabase requires email confirmation, the local E2E harness then confirms
  // that same UI-created test user with a local copy of the secret key so
  // sign-in can be tested without inbox automation. This does not prove email
  // delivery, template rendering, or manual confirmation links; those stay
  // provider setup checks. Hosted guest billing also requires the key in the
  // Vercel server runtime. It must never be exposed to browser code, logs, or
  // committed test artifacts.
  await prepareProtectedPreviewAccess(page);
  await signUp(page, { email: PROD_E2E_EMAIL, password: PROD_E2E_PASSWORD });

  const status = await fetchUserStatus(page);
  if (status.body?.authenticated === true) {
    return;
  }

  const user = await findSupabaseProdUserByEmail();
  await confirmSupabaseProdUser(user);

  await signInProdUser(page);
}

export async function establishProdUserSession(page: Page) {
  await prepareProtectedPreviewAccess(page);

  if (PROD_E2E_AUTH_MODE === 'signup') {
    await signUpProdUser(page);
    return;
  }

  await signInProdUser(page);
}

export async function prepareProtectedPreviewAccess(page: Page) {
  if (!VERCEL_AUTOMATION_BYPASS_SECRET) return;

  await page.context().setExtraHTTPHeaders({
    'x-vercel-protection-bypass': VERCEL_AUTOMATION_BYPASS_SECRET,
    'x-vercel-set-bypass-cookie': 'true',
  });
}

