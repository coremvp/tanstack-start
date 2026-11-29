import { createFileRoute } from '@tanstack/react-router';
import { LiveProjectDetail } from "@/components/projects/live-projects";

export default function ProjectPage() {
  const { projectId } = Route.useParams();
  return <LiveProjectDetail key={projectId} projectId={projectId} />;
}

export const Route = createFileRoute('/dashboard/projects/$projectId')({
  component: ProjectPage,
});
