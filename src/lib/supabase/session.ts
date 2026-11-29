import { SupabaseClient, User } from "@supabase/supabase-js";

export async function requireUserAuth(supabase: SupabaseClient): Promise<User> {
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) throw new Error("User not authenticated");

  return user;
}
