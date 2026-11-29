import '@tanstack/react-start/server-only';

import { hasServerAccounts } from './available.server';
import { createSupabaseServerClient } from './server';

export async function updateSession() {
  if (!hasServerAccounts()) return;
  const supabase = await createSupabaseServerClient();
  await supabase.auth.getClaims();
}
