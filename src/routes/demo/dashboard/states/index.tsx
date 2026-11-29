import { createFileRoute } from '@tanstack/react-router';
import { DemoStates } from "@/components/dashboard/demo-states";

export default function DemoStatesPage() {
  return <DemoStates />;
}

export const Route = createFileRoute('/demo/dashboard/states/')({
  component: DemoStatesPage,
});
