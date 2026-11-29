import { createFileRoute } from '@tanstack/react-router';
import { DemoOrganization } from "@/components/dashboard/demo-organization";

export default function DemoOrganizationPage() {
  return <DemoOrganization />;
}

export const Route = createFileRoute('/demo/dashboard/organizations/')({
  component: DemoOrganizationPage,
});
