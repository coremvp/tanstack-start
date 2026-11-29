import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { SubscriptionPricing } from '@/components/pricing';
import { createPublicMetadata } from '@/lib/seo';

const getCheckout = createServerFn({ method: 'GET' })
  .validator(z.object({ provider: z.unknown().optional() }))
  .handler(async ({ data }) => {
    const { getPricingOptions } = await import('@/lib/pricing.server');
    return getPricingOptions('subscription', data.provider);
  });

export const Route = createFileRoute('/_marketing/pricing/subscription')({
  validateSearch: (search: Record<string, unknown>): { provider?: unknown } => ({ provider: search.provider }),
  loaderDeps: ({ search }) => ({ provider: search.provider }),
  loader: ({ deps }) => getCheckout({ data: deps }),
  staleTime: 0,
  gcTime: 0,
  shouldReload: true,
  head: () => createPublicMetadata({
    title: 'Subscription pricing demo',
    description: 'Explore checkout and durable access with Stripe or Polar in this template.',
    path: '/pricing/subscription',
  }),
  component: function PricingPage() { return <SubscriptionPricing checkout={Route.useLoaderData()} />; },
});
