import { createFileRoute } from '@tanstack/react-router';
import { OrganizationsList } from "@/components/organizations/organizations-list";

export default function OrganizationsPage() {
  return <OrganizationsList />;
}

export const Route = createFileRoute('/dashboard/organizations/')({
  component: OrganizationsPage,
});
