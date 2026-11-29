import { createFileRoute } from '@tanstack/react-router';
import { DemoRecords } from "@/components/dashboard/demo-records";

export default function DashboardRecordsPage() {
  return <DemoRecords showSampleBadge />;
}

export const Route = createFileRoute('/dashboard/records/')({
  component: DashboardRecordsPage,
});
