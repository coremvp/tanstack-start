'use client';

import { createBrowserClient } from '@supabase/ssr';
import { Database } from '@/types/db';
import { supabaseFetch } from '@/lib/supabase/fetch';

let clientInstance: ReturnType<typeof createBrowserClient<Database>> | null =
  null;

export const createClient = () => {
  // Return cached instance if available
  if (clientInstance) {
    return clientInstance;
  }

  const supabaseUrl = import.meta.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabasePublishableKey =
    import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  // In browser, env vars should be available
  if (supabaseUrl && supabasePublishableKey) {
    clientInstance = createBrowserClient<Database>(
      supabaseUrl,
      supabasePublishableKey,
      {
        global: {
          fetch: supabaseFetch,
        },
      },
    );
    return clientInstance;
  }

  // During SSR without env vars, throw a helpful error
  throw new Error(
    'Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variables.',
  );
};
