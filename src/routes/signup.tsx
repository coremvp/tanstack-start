import { ACCOUNTS_UNAVAILABLE } from '@/lib/supabase/config';
import { useAccountsAvailable } from '@/lib/supabase/accounts';
import { createFileRoute } from '@tanstack/react-router';
import { AuthCover } from '@/components/auth-cover';
import { SignupForm } from '@/components/signup-form';
import { createNoIndexMetadata } from '@/lib/seo';

export const Route = createFileRoute('/signup')({
  head: () => createNoIndexMetadata('Create an account', 'Create your account to start using the application.'),
  component: SignUp,
});

function SignUp() {
  const accountsAvailable = useAccountsAvailable();
  return (
    <main className="grid min-h-svh bg-background md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      {accountsAvailable ? <SignupForm /> : <p>{ACCOUNTS_UNAVAILABLE}</p>}
      <AuthCover />
    </main>
  );
}
