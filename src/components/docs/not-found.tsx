import { Link } from '@tanstack/react-router';

export default function NotFound() {
  return (
    <>
    <meta name="robots" content="noindex, nofollow" />
    <div className="flex min-h-[60vh] flex-col items-center justify-center px-4 text-center">
      <div className="space-y-3">
        <p className="text-sm font-semibold uppercase tracking-widest text-fd-muted-foreground">
          Error 404
        </p>
        <h1 className="text-4xl font-bold tracking-tight">Page not found</h1>
        <p className="mx-auto max-w-md text-fd-muted-foreground">
          The documentation page you&apos;re looking for doesn&apos;t exist or has been moved.
        </p>
      </div>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
        <Link
          to="/docs/$" params={{ _splat: "" }}
          className="inline-flex items-center justify-center rounded-md bg-fd-primary px-5 py-2.5 text-sm font-medium text-fd-primary-foreground transition-colors hover:bg-fd-primary/90"
        >
          Go to docs
        </Link>
        <Link
          to="/"
          className="inline-flex items-center justify-center rounded-md border border-fd-border px-5 py-2.5 text-sm font-medium transition-colors hover:bg-fd-accent"
        >
          Go home
        </Link>
      </div>
    </div>
    </>
  );
}
