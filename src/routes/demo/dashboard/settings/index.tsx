import { createFileRoute } from '@tanstack/react-router';
import { DemoSettings } from "@/components/dashboard/demo-settings";

export default function DemoSettingsPage() {
  return <DemoSettings />;
}

export const Route = createFileRoute('/demo/dashboard/settings/')({
  component: DemoSettingsPage,
});
