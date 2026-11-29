'use client';

import { useMutation } from '@tanstack/react-query';

import type {
  AuthBaseResult,
  AuthRedirectResult,
  EmailSignInParams,
  OAuthSignInParams,
  OAuthSignInResult,
  PasswordSignInParams,
  SignUpParams,
} from '@/services/auth';

async function postJson<TResponse>(
  url: string,
  payload?: unknown
): Promise<TResponse> {
  const hasPayload = payload !== undefined;
  const response = await fetch(url, {
    method: 'POST',
    headers: hasPayload
      ? {
          'Content-Type': 'application/json',
        }
      : undefined,
    body: hasPayload ? JSON.stringify(payload) : undefined,
  });

  const data = (await response.json()) as TResponse;

  return data;
}

export function usePasswordSignInMutation() {
  return useMutation<AuthRedirectResult, Error, PasswordSignInParams>({
    mutationKey: ['auth', 'password-sign-in'],
    mutationFn: (payload) =>
      postJson<AuthRedirectResult>('/api/auth/sign-in/password', payload),
  });
}

export function useEmailSignInMutation() {
  return useMutation<AuthRedirectResult, Error, EmailSignInParams>({
    mutationKey: ['auth', 'email-sign-in'],
    mutationFn: (payload) =>
      postJson<AuthRedirectResult>('/api/auth/sign-in/email', payload),
  });
}

export function useSignUpMutation() {
  return useMutation<AuthBaseResult, Error, SignUpParams>({
    mutationKey: ['auth', 'sign-up'],
    mutationFn: (payload) =>
      postJson<AuthBaseResult>('/api/auth/sign-up', payload),
  });
}

export function useOAuthSignInMutation() {
  return useMutation<OAuthSignInResult, Error, OAuthSignInParams>({
    mutationKey: ['auth', 'oauth'],
    mutationFn: (payload) =>
      postJson<OAuthSignInResult>('/api/auth/oauth', payload),
  });
}

export function useSignOutMutation() {
  return useMutation<AuthBaseResult, Error>({
    mutationKey: ['auth', 'sign-out'],
    mutationFn: () => postJson<AuthBaseResult>('/api/auth/sign-out'),
  });
}
