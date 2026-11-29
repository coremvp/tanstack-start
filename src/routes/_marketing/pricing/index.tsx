import { createFileRoute } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { LifetimePricing } from '@/components/pricing';
import { createPublicMetadata } from '@/lib/seo';

const getCheckout = createServerFn({ method: 'GET' })
  .validator(z.object({ provider: z.unknown().optional() }))
  .handler(async ({ data }) => {
    const { getPricingOptions } = await import('@/lib/pricing.server');
    return getPricingOptions('lifetime', data.provider);
  });

export const Route = createFileRoute('/_marketing/pricing/')({
  validateSearch: (search: Record<string, unknown>): { provider?: unknown } => ({ provider: search.provider }),
  loaderDeps: ({ search }) => ({ provider: search.provider }),
  loader: ({ deps }) => getCheckout({ data: deps }),
  staleTime: 0,
  gcTime: 0,
  shouldReload: true,
  head: () => createPublicMetadata({
    title: 'Lifetime pricing demo',
    description: 'Explore checkout and durable access with Stripe or Polar in this template.',
    path: '/pricing',
  }),
  component: function PricingPage() { return <LifetimePricing checkout={Route.useLoaderData()} />; },
});
