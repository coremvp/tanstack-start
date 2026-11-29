import { createFileRoute } from '@tanstack/react-router';
import { DemoOnboarding } from "@/components/dashboard/demo-onboarding";

export default function DemoOnboardingPage() {
  return <DemoOnboarding />;
}

export const Route = createFileRoute('/demo/dashboard/onboarding/')({
  component: DemoOnboardingPage,
});
