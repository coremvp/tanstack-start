import type { StripeCatalogMode } from '@/config/stripe-catalog';

export function resolveStripeSecretKey(
  mode: StripeCatalogMode,
  secretKey?: string,
  liveSecretKey?: string,
): string {
  const key = (mode === 'live' ? liveSecretKey || secretKey : secretKey)?.trim();
  if (!key || !new RegExp(`^(sk|rk)_${mode}_.+`).test(key)) {
    throw new Error(`Configure a ${mode} Stripe secret key for NEXT_PUBLIC_STRIPE_MODE=${mode}`);
  }
  return key;
}
