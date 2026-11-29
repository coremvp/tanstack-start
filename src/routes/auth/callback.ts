import { createFileRoute } from '@tanstack/react-router';

import { createSupabaseServerClient } from '@/lib/supabase/server';
import { getURL } from '@/utils/helpers';

const callbackFailureUrl = () => getURL('/signin?auth_error=callback');

export async function GET(request: Request) {
  const searchParams = new URL(request.url).searchParams;
  if (searchParams.has('error')) return Response.redirect(callbackFailureUrl(), 307);
  const code = searchParams.get('code');
  if (!code) return Response.redirect(getURL('/auth/reset-password'), 307);
  try {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    return Response.redirect(error ? callbackFailureUrl() : getURL('/dashboard'), 307);
  } catch {
    return Response.redirect(callbackFailureUrl(), 307);
  }
}

export const Route = createFileRoute('/auth/callback')({
  server: { handlers: { GET: ({ request }) => GET(request) } },
});
