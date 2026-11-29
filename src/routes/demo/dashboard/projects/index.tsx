import { createFileRoute } from '@tanstack/react-router';
import { PreviewProjectsList } from "@/components/projects/preview-projects";

export default function ProjectsPreviewPage() {
  return <PreviewProjectsList />;
}

export const Route = createFileRoute('/demo/dashboard/projects/')({
  component: ProjectsPreviewPage,
});
