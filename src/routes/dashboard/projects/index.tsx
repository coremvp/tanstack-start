import { createFileRoute } from '@tanstack/react-router';
import { LiveProjectsList } from "@/components/projects/live-projects";

export default function ProjectsPage() {
  return <LiveProjectsList />;
}

export const Route = createFileRoute('/dashboard/projects/')({
  component: ProjectsPage,
});
