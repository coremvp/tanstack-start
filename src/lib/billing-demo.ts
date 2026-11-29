import { createServerFn } from '@tanstack/react-start';

export const getBillingDemo = createServerFn({ method: 'GET' }).handler(async () => {
  const { isDemoBillingProviderSelectorEnabled } = await import('@/config/payments');
  return isDemoBillingProviderSelectorEnabled();
});
