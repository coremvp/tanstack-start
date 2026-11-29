import { createFileRoute } from '@tanstack/react-router';
import { BillingPageSkeleton } from "@/components/dashboard/billing-page-content";
import { DemoBilling } from "@/components/dashboard/demo-billing";

export default function DemoBillingPage() {
  return <DemoBilling />;
}

export const Route = createFileRoute('/demo/dashboard/billing/')({
  component: DemoBillingPage,
  pendingComponent: BillingPageSkeleton,
});
