"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import { useAccountsAvailable } from "@/lib/supabase/accounts";
import { hasBrowserSupabaseConfig } from "@/lib/supabase/config";
import { useEffect } from "react";

export const AUTH_QUERY_KEY = ["auth", "session"] as const;

export function useGetUserSession() {
  const queryClient = useQueryClient();
  // A kept Supabase session never shows as signed in while accounts are off.
  const accountsAvailable = useAccountsAvailable();
  const supabase = accountsAvailable && hasBrowserSupabaseConfig() ? createClient() : null;

  const query = useQuery({
    queryKey: AUTH_QUERY_KEY,
    queryFn: async () => {
      if (!supabase) return null;
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      return data.session;
    },
    staleTime: 5 * 60 * 1000,
  });

  useEffect(() => {
    if (!supabase) return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const previous = queryClient.getQueryData<{ user?: { id: string } }>(
        AUTH_QUERY_KEY,
      );
      if (previous?.user?.id && previous.user.id !== session?.user.id) {
        void queryClient.cancelQueries({ queryKey: ["projects"] });
        queryClient.removeQueries({ queryKey: ["projects"] });
      }
      queryClient.setQueryData(AUTH_QUERY_KEY, session);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [supabase, queryClient]);

  return query;
}

export function useUser() {
  const { data: session } = useGetUserSession();
  return session?.user ?? null;
}

export function useSession() {
  const { data: session } = useGetUserSession();
  return session;
}
