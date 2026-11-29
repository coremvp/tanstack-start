import { createFileRoute } from '@tanstack/react-router';
import { AccountSettings } from "@/components/dashboard/account-settings";

export default function DemoAccountPage() {
  return <AccountSettings preview />;
}

export const Route = createFileRoute('/demo/dashboard/account/')({
  component: DemoAccountPage,
});
