import { createFileRoute } from '@tanstack/react-router';
import { DemoOnboarding } from "@/components/dashboard/demo-onboarding";

export default function DashboardOnboardingPage() {
  return <DemoOnboarding showSampleBadge />;
}

export const Route = createFileRoute('/dashboard/onboarding/')({
  component: DashboardOnboardingPage,
});
