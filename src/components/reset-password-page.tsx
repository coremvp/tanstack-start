'use client';

import { useRouter } from '@tanstack/react-router';
import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';

import { Container } from '@/components/container';
import { Button } from '@/components/ui/button';
import { getAuthErrorMessage } from '@/hooks/auth/auth-result';
import { reconcileAuthTransition } from '@/hooks/auth/reconcile-auth-transition';
import { ACCOUNTS_UNAVAILABLE } from '@/lib/supabase/config';
import { useAccountsAvailable } from '@/lib/supabase/accounts';
import { createClient } from '@/lib/supabase/client';
import {
  getPasswordMinimumError,
  PASSWORD_MIN_LENGTH,
} from '@/services/auth/password';
import type { AuthBaseResult } from '@/services/auth/types';

type Phase = 'init' | 'ready' | 'submitting' | 'done' | 'error';

type RecoveryParams = {
  accessToken: string;
  email?: string | null;
  refreshToken: string;
  type: string | null;
};

const parseHashParams = (): RecoveryParams | null => {
  if (typeof window === 'undefined') return null;

  const hash = window.location.hash.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  const type = params.get('type');
  const email = params.get('email');

  if (!accessToken || !refreshToken || !type) return null;

  return { accessToken, email, refreshToken, type };
};

export default function ResetPasswordPage() {
  if (!useAccountsAvailable()) return <main><p>{ACCOUNTS_UNAVAILABLE}</p></main>;
  return <ConfiguredResetPasswordPage />;
}

function ConfiguredResetPasswordPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const supabase = createClient();

  const [phase, setPhase] = useState<Phase>('init');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [tokens, setTokens] = useState<{
    accessToken: string;
    refreshToken: string;
  } | null>(null);

  const shouldShowForm = useMemo(
    () => phase === 'ready' || phase === 'submitting',
    [phase],
  );

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.slice(1));
    if (hashParams.has('error')) {
      router.navigate({ href: '/signin?auth_error=callback', replace: true });
      return;
    }

    const parsed = parseHashParams();

    if (!parsed) {
      setError('Invalid or missing password setup link.');
      setPhase('error');
      return;
    }

    if (parsed.type !== 'recovery') {
      setError('This link is not a password setup link.');
      setPhase('error');
      return;
    }

    const run = async () => {
      try {
        const { error: sessionError } = await supabase.auth.setSession({
          access_token: parsed.accessToken,
          refresh_token: parsed.refreshToken,
        });

        if (sessionError) {
          throw sessionError;
        }

        setTokens({
          accessToken: parsed.accessToken,
          refreshToken: parsed.refreshToken,
        });

        const { data, error: userError } = await supabase.auth.getUser();

        if (userError) {
          throw userError;
        }

        setEmail(data.user?.email ?? parsed.email ?? '');
        setPhase('ready');
      } catch {
        setError('Failed to validate password setup link.');
        setPhase('error');
      }
    };

    void run();
  }, [router, supabase.auth]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!tokens) {
      setError('Recovery session missing. Please request a new setup email.');
      setPhase('error');
      return;
    }

    if (!email) {
      setError('Email missing. Please request a new setup email.');
      return;
    }

    const passwordError = getPasswordMinimumError(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (password !== passwordConfirm) {
      setError('Passwords do not match.');
      return;
    }

    setPhase('submitting');
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        password,
      });

      if (updateError) {
        throw updateError;
      }

      const signInResponse = await fetch('/api/auth/sign-in/password', {
        body: JSON.stringify({ email, password }),
        headers: { 'Content-Type': 'application/json' },
        method: 'POST',
      });
      let signInResult: AuthBaseResult;

      try {
        signInResult = (await signInResponse.json()) as AuthBaseResult;
      } catch {
        throw new Error(
          'Unable to sign in after setting your password. Please try again.',
        );
      }

      if (!signInResponse.ok || !signInResult.ok) {
        throw new Error(
          getAuthErrorMessage(
            signInResult,
            'Sign-in failed after password update.',
          ),
        );
      }

      reconcileAuthTransition(queryClient);
      setPhase('done');
      router.clearCache();
      await router.navigate({ href: '/dashboard' });
      router.clearCache();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to set password.');
      setPhase('ready');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Container className="flex min-h-screen items-center justify-center py-12">
        <div className="w-full max-w-md space-y-6 rounded-lg border border-border bg-background p-6 shadow-sm">
          <div className="space-y-2 text-center">
            <h1 className="text-2xl font-semibold">Set your password</h1>
            <p className="text-sm text-muted-foreground">
              Finish account setup to access your workspace.
            </p>
          </div>

          {error && (
            <div
              className="rounded border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              {error}
            </div>
          )}

          {phase === 'init' && (
            <p className="text-sm text-muted-foreground">Validating link...</p>
          )}

          {shouldShowForm && (
            <form method="post" className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="email">
                  Email
                </label>
                <input
                  className="w-full rounded-md border border-border bg-background px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                  id="email"
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  type="email"
                  value={email}
                />
              </div>

              <div className="space-y-2">
                <label className="block text-sm font-medium" htmlFor="password">
                  New password
                </label>
                <input
                  className="w-full rounded-md border border-border bg-background px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                  id="password"
                  minLength={PASSWORD_MIN_LENGTH}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </div>

              <div className="space-y-2">
                <label
                  className="block text-sm font-medium"
                  htmlFor="passwordConfirm"
                >
                  Confirm password
                </label>
                <input
                  className="w-full rounded-md border border-border bg-background px-3 py-2 focus:outline-none focus:ring-2 focus:ring-primary"
                  id="passwordConfirm"
                  minLength={PASSWORD_MIN_LENGTH}
                  onChange={(event) => setPasswordConfirm(event.target.value)}
                  required
                  type="password"
                  value={passwordConfirm}
                />
              </div>

              <Button
                className="w-full"
                disabled={phase === 'submitting' || phase === 'error'}
                type="submit"
              >
                {phase === 'submitting'
                  ? 'Saving...'
                  : 'Save password and continue'}
              </Button>
            </form>
          )}

          {phase === 'error' && !shouldShowForm && (
            <p className="text-sm text-muted-foreground">
              This link is invalid or expired. Please request a new setup email.
            </p>
          )}
        </div>
      </Container>
    </div>
  );
}
