import { createFileRoute } from '@tanstack/react-router';
import { DemoActivity } from "@/components/dashboard/demo-activity";

export default function DashboardActivityPage() {
  return <DemoActivity showSampleBadge />;
}

export const Route = createFileRoute('/dashboard/activity/')({
  component: DashboardActivityPage,
});
