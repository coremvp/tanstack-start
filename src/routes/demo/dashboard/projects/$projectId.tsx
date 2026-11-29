import { createFileRoute } from '@tanstack/react-router';
import { PreviewProjectDetail } from "@/components/projects/preview-projects";

export default function ProjectPreviewPage() {
  const { projectId } = Route.useParams();
  return <PreviewProjectDetail projectId={projectId} />;
}

export const Route = createFileRoute('/demo/dashboard/projects/$projectId')({
  component: ProjectPreviewPage,
});
