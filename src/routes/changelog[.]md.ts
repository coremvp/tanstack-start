import { createFileRoute } from '@tanstack/react-router';
export const Route = createFileRoute('/changelog.md')({ server: { handlers: {
  GET: async () => (await import('./llms[.]mdx/changelog')).GET(),
  HEAD: async () => (await import('./llms[.]mdx/changelog')).HEAD(),
} } });
