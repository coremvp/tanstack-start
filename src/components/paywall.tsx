import { Lock } from 'lucide-react';
import { Link } from '@tanstack/react-router';

export function Paywall() {
  return (
    <div className="bg-card border border-border rounded-lg p-8 shadow-lg text-center" data-testid="paywall">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4">
        <Lock className="w-8 h-8 text-primary" />
      </div>

      <p className="text-muted-foreground mb-6">
        This content is restricted. Sign in to check your access.
      </p>

      <div className="flex flex-col sm:flex-row gap-3 justify-center">
        <Link
          to="/signin"
          className="px-6 py-2 border border-border rounded-md hover:bg-accent transition-colors"
        >
          Sign In
        </Link>
        <Link
          to="/pricing"
          className="px-6 py-2 bg-primary text-primary-foreground rounded-md hover:bg-primary/90 transition-colors font-medium"
        >
          See plans
        </Link>
      </div>
    </div>
  );
}
