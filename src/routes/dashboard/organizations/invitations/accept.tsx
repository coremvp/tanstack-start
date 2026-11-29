import { createFileRoute } from '@tanstack/react-router';
import { AcceptInvitation } from '@/components/organizations/accept-invitation';
import { createNoIndexMetadata } from '@/lib/seo';

export const Route = createFileRoute('/dashboard/organizations/invitations/accept')({
  head: ({ match }) => {
    const head = createNoIndexMetadata(match.context.dashboard.messages.DashboardServer.acceptInvitation);
    return { meta: [
      ...head.meta,
      { name: 'referrer', content: 'no-referrer' },
    ] };
  },
  component: AcceptInvitation,
});
