import { createFileRoute } from '@tanstack/react-router';
import { DemoActivity } from "@/components/dashboard/demo-activity";

export default function DemoActivityPage() {
  return <DemoActivity />;
}

export const Route = createFileRoute('/demo/dashboard/activity/')({
  component: DemoActivityPage,
});
