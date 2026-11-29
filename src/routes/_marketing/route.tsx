import { createFileRoute, Outlet } from '@tanstack/react-router';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';

export const Route = createFileRoute('/_marketing')({
  component: function MarketingLayout() {
    return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip">
      <Header />
      <div className="flex-1"><Outlet /></div>
      <Footer />
    </div>
    );
  },
});
