import '@tanstack/react-start/server-only';

import { createServerClient } from '@supabase/ssr';
import { getCookies, getResponseHeaders, setCookie, setResponseHeader } from '@tanstack/react-start/server';
import { parseSetCookie } from 'cookie-es';

import { Database } from '@/types/db';
import { supabaseFetch } from '@/lib/supabase/fetch';

export async function createSupabaseServerClient() {
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: {
        fetch: supabaseFetch,
      },
      cookies: {
        getAll() {
          const cookies = getCookies();
          // Native request cookies remain the incoming view. Reuse Start's
          // pending response state so later clients see refreshes/deletions.
          for (const header of getResponseHeaders().getSetCookie()) {
            const cookie = parseSetCookie(header);
            if (cookie) cookies[cookie.name] = cookie.value;
          }
          return Object.entries(cookies).map(([name, value]) => ({ name, value }));
        },
        setAll(cookiesToSet, headers) {
          cookiesToSet.forEach(({ name, value, options }) => setCookie(name, value, options));
          Object.entries(headers).forEach(([name, value]) => setResponseHeader(name, value));
        },
      },
    },
  );
}
