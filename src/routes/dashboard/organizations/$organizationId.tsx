import { createFileRoute } from '@tanstack/react-router';
import { OrganizationDetail } from "@/components/organizations/organization-detail";

export default function OrganizationPage() {
  const { organizationId } = Route.useParams();

  return <OrganizationDetail organizationId={organizationId} />;
}

export const Route = createFileRoute('/dashboard/organizations/$organizationId')({
  component: OrganizationPage,
});
