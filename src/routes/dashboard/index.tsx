import { createFileRoute } from '@tanstack/react-router';
import { AuthenticatedOverview } from "@/components/dashboard/authenticated-overview";

export default function DashboardPage() {
  return <AuthenticatedOverview />;
}

export const Route = createFileRoute('/dashboard/')({
  component: DashboardPage,
});
