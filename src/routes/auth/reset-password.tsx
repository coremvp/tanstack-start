import { createFileRoute } from '@tanstack/react-router';
import ResetPasswordPage from '@/components/reset-password-page';
import { createNoIndexMetadata } from '@/lib/seo';
export const Route = createFileRoute('/auth/reset-password')({
  head: () => createNoIndexMetadata('Complete authentication', 'Complete the requested account authentication step.'),
  component: ResetPasswordPage,
});
