import { createFileRoute } from '@tanstack/react-router';
import { BillingPageSkeleton } from "@/components/dashboard/billing-page-content";
import { BillingDashboard } from "@/components/dashboard/billing-dashboard";

export default function BillingPage() {
  return <BillingDashboard />;
}

export const Route = createFileRoute('/dashboard/billing/')({
  component: BillingPage,
  pendingComponent: BillingPageSkeleton,
});
