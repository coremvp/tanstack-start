import { Link } from '@tanstack/react-router';

export default function NotFound() {
  return (
    <>
    <meta name="robots" content="noindex, nofollow" />
    <main className="flex min-h-screen flex-col items-center justify-center bg-white px-4">
      <div className="text-center">
        <div className="space-y-3">
          <p className="text-sm font-semibold uppercase tracking-widest text-gray-500">
            Error 404
          </p>
          <h1 className="text-5xl font-bold tracking-tight text-gray-900">
            Page not found
          </h1>
          <p className="mx-auto max-w-md text-lg text-gray-600">
            The page you&apos;re looking for doesn&apos;t exist or has been moved.
          </p>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-full bg-gray-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-gray-800"
          >
            Go home
          </Link>
          <Link
            to="/docs/$" params={{ _splat: "" }}
            className="inline-flex items-center justify-center rounded-full border border-gray-300 bg-white px-6 py-3 text-sm font-semibold text-gray-900 shadow-sm transition-colors hover:bg-gray-50"
          >
            Browse docs
          </Link>
        </div>
      </div>
    </main>
    </>
  );
}
