import { createFileRoute } from '@tanstack/react-router';
import { DemoSettings } from "@/components/dashboard/demo-settings";

export default function DashboardSettingsPage() {
  return <DemoSettings showSampleBadge />;
}

export const Route = createFileRoute('/dashboard/settings/')({
  component: DashboardSettingsPage,
});
