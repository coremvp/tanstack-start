import { createFileRoute, Outlet } from '@tanstack/react-router';
import { PricingBillingPeriodProvider } from '@/components/pricing/pricing-billing-period';

export const Route = createFileRoute('/_marketing/pricing')({
  component: () => <PricingBillingPeriodProvider><Outlet /></PricingBillingPeriodProvider>,
});
