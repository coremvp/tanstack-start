import { createFileRoute } from '@tanstack/react-router';
import { DemoOverview } from "@/components/dashboard/demo-overview";

export default function DashboardDemoPage() {
  return <DemoOverview />;
}

export const Route = createFileRoute('/demo/dashboard/')({
  component: DashboardDemoPage,
});
