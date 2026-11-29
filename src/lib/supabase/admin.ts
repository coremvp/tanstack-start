import '@tanstack/react-start/server-only';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import type { Database } from '@/types/db';
import { supabaseFetch } from '@/lib/supabase/fetch';

let cachedAdminClient: SupabaseClient<Database> | null = null;

export const createSupabaseAdminClient = (): SupabaseClient<Database> => {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!supabaseUrl) {
    throw new Error(
      'NEXT_PUBLIC_SUPABASE_URL is required for admin operations.',
    );
  }

  if (!secretKey) {
    throw new Error('SUPABASE_SECRET_KEY is required for admin operations.');
  }

  cachedAdminClient ??= createClient<Database>(supabaseUrl, secretKey, {
    global: {
      fetch: supabaseFetch,
    },
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });

  return cachedAdminClient;
};
