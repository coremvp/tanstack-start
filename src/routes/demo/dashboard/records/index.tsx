import { createFileRoute } from '@tanstack/react-router';
import { DemoRecords } from "@/components/dashboard/demo-records";

export default function DemoRecordsPage() {
  return <DemoRecords />;
}

export const Route = createFileRoute('/demo/dashboard/records/')({
  component: DemoRecordsPage,
});
