import { createFileRoute } from '@tanstack/react-router';
import { DemoStates } from "@/components/dashboard/demo-states";

export default function DashboardStatesPage() {
  return <DemoStates />;
}

export const Route = createFileRoute('/dashboard/states/')({
  component: DashboardStatesPage,
});
