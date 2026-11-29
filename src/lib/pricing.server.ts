import '@tanstack/react-start/server-only';
import { getCookie, setResponseHeader } from '@tanstack/react-start/server';
import { getPricingCheckoutOptions } from '@/services/billing/checkout';
import { pricingProviderCookie } from '@/types/payments';

export function getPricingOptions(mode: 'lifetime' | 'subscription', preferredProvider?: unknown) {
  setResponseHeader('Cache-Control', 'private, no-store');
  setResponseHeader('Vary', 'Cookie');
  return getPricingCheckoutOptions(mode, preferredProvider ?? getCookie(pricingProviderCookie));
}
