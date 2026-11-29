"use client";

import { AuthFormLayout } from "@/components/auth-form-layout";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import {
  useOAuthSignInMutation,
  usePasswordSignInMutation,
} from "@/hooks/auth/use-auth-mutations";
import { getAuthErrorMessage } from "@/hooks/auth/auth-result";
import { reconcileAuthTransition } from "@/hooks/auth/reconcile-auth-transition";
import { Link } from '@tanstack/react-router';
import { useHydrated, useRouter } from '@tanstack/react-router';
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { OAuthProvider } from "@/services/auth/types";

export function LoginForm({
  className,
  authCallbackFailed = false,
  ...props
}: React.ComponentProps<"div"> & { authCallbackFailed?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [errorMessage, setErrorMessage] = useState<string | null>(
    authCallbackFailed ? "Unable to complete sign in. Please try again." : null,
  );
  const isHydrated = useHydrated();
  const passwordSignIn = usePasswordSignInMutation();
  const oauthSignIn = useOAuthSignInMutation();
  const isLoading = passwordSignIn.isPending || oauthSignIn.isPending;
  const interactionsDisabled = !isHydrated || isLoading;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    setErrorMessage(null);

    try {
      const result = await passwordSignIn.mutateAsync({ email, password });

      if (!result.ok) {
        setErrorMessage(
          getAuthErrorMessage(
            result,
            "Unable to sign in with those credentials.",
          ),
        );
        return;
      }

      reconcileAuthTransition(queryClient);
      router.clearCache();
      await router.navigate({ href: result.redirectPath });
      router.clearCache();
    } catch (error) {
      console.error("Password sign in failed", error);
      setErrorMessage("Unable to sign in. Please try again.");
    }
  };

  const handleOAuthSignIn = (provider: OAuthProvider) => {
    oauthSignIn.mutate(
      { provider },
      {
        onSuccess: (result) => {
          if (result.ok && "redirectUrl" in result && result.redirectUrl) {
            window.location.href = result.redirectUrl;
            return;
          }

          if ("redirectPath" in result && result.redirectPath) {
            router.navigate({ href: result.redirectPath });
          }
        },
        onError: (error) => {
          console.error("OAuth sign in failed", error);
        },
      },
    );
  };

  return (
    <AuthFormLayout
      title="Welcome back."
      description="Pick up where you left off."
      className={className}
      {...props}
    >
      <form method="post" className="w-full" onSubmit={handleSubmit}>
        <fieldset disabled={!isHydrated} className="min-w-0">
        <FieldGroup className="gap-5">
          <Field>
            <Button
              variant="outline"
              type="button"
              className="h-11 w-full justify-center rounded-full"
              onClick={() => handleOAuthSignIn("google")}
              disabled={interactionsDisabled}
            >
              <img
                src="/logos/google-logo.webp"
                alt=""
                width={16}
                height={16}
                className="size-4 object-contain"
              />
              Login with Google
            </Button>
          </Field>
          <FieldSeparator className="*:data-[slot=field-separator-content]:bg-background">
            Or use your email
          </FieldSeparator>
          <Field>
            <FieldLabel htmlFor="email">Email</FieldLabel>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="h-11 rounded-lg"
              required
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              className="h-11 rounded-lg"
              required
            />
          </Field>
          {errorMessage && (
            <p className="text-destructive text-sm" role="alert">
              {errorMessage}
            </p>
          )}
          <Field>
            <Button
              className="h-11 rounded-full"
              type="submit"
              disabled={interactionsDisabled}
            >
              {isLoading ? "Logging in..." : "Login"}
            </Button>
          </Field>
          <FieldDescription className="text-center">
            Don&apos;t have an account? <Link to="/signup">Sign up</Link>
          </FieldDescription>
        </FieldGroup>
        </fieldset>
      </form>
    </AuthFormLayout>
  );
}
