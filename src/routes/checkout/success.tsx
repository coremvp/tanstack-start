import { createFileRoute } from '@tanstack/react-router';
import { getBillingDemo } from '@/lib/billing-demo';
import CheckoutSuccessPage from '@/components/checkout-success-page';
import { createNoIndexMetadata } from '@/lib/seo';
export const Route = createFileRoute('/checkout/success')({
  loader: () => getBillingDemo(),
  validateSearch: (search: Record<string, unknown>): { error?: string | string[]; error_description?: string | string[] } => ({
    error: typeof search.error === 'string' || Array.isArray(search.error) ? search.error as string | string[] : undefined,
    error_description: typeof search.error_description === 'string' || Array.isArray(search.error_description) ? search.error_description as string | string[] : undefined,
  }),
  head: () => createNoIndexMetadata('Checkout result', 'Review the result of your checkout.'),
  component: function CheckoutResultPage() { return <CheckoutSuccessPage searchParams={Route.useSearch()} billingDemo={Route.useLoaderData()} />; },
});
