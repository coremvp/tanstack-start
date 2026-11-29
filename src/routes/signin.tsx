import { ACCOUNTS_UNAVAILABLE } from '@/lib/supabase/config';
import { useAccountsAvailable } from '@/lib/supabase/accounts';
import { createFileRoute } from '@tanstack/react-router';
import { AuthCover } from '@/components/auth-cover';
import { LoginForm } from '@/components/login-form';
import { createNoIndexMetadata } from '@/lib/seo';

export const Route = createFileRoute('/signin')({
  validateSearch: (search: Record<string, unknown>): { auth_error?: string | string[] } => ({
    auth_error: typeof search.auth_error === 'string' || Array.isArray(search.auth_error)
      ? search.auth_error as string | string[] : undefined,
  }),
  head: () => createNoIndexMetadata('Sign in', 'Sign in to your account.'),
  component: SignIn,
});

function SignIn() {
  const { auth_error } = Route.useSearch();
  const accountsAvailable = useAccountsAvailable();
  return (
    <main className="grid min-h-svh bg-background md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {accountsAvailable ? <LoginForm authCallbackFailed={auth_error === 'callback'} /> : <p>{ACCOUNTS_UNAVAILABLE}</p>}
      <AuthCover />
    </main>
  );
}
