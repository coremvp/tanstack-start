import { createFileRoute } from '@tanstack/react-router';
import { DemoTrafficAnalyticsSkeleton } from "@/components/dashboard/demo-traffic-analytics";
import { DemoTrafficAnalytics } from "@/components/dashboard/demo-traffic-analytics";

export default function DemoAnalyticsPage() {
  return <DemoTrafficAnalytics />;
}

export const Route = createFileRoute('/demo/dashboard/analytics/')({
  component: DemoAnalyticsPage,
  pendingComponent: DemoTrafficAnalyticsSkeleton,
});
