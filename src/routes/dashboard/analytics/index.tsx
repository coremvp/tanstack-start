import { createFileRoute } from '@tanstack/react-router';
import { DemoTrafficAnalyticsSkeleton } from "@/components/dashboard/demo-traffic-analytics";
import { DemoTrafficAnalytics } from "@/components/dashboard/demo-traffic-analytics";

export default function DashboardAnalyticsPage() {
  return <DemoTrafficAnalytics showSampleBadge />;
}

export const Route = createFileRoute('/dashboard/analytics/')({
  component: DashboardAnalyticsPage,
  pendingComponent: DemoTrafficAnalyticsSkeleton,
});
