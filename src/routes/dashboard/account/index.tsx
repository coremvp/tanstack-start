import { createFileRoute } from '@tanstack/react-router';
import { AccountSettings } from "@/components/dashboard/account-settings";

export default function AccountPage() {
  return <AccountSettings />;
}

export const Route = createFileRoute('/dashboard/account/')({
  component: AccountPage,
});
