import { ArrowRightIcon } from "@heroicons/react/24/outline";
import { Link } from '@tanstack/react-router';

import { formatDate } from "@/components/blog/blog-card";
import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
export function LatestChanges({ pages }: { pages: {
  path: string; slugs: string[]; data: { title: string; description?: string; date: string };
}[] }) {
  if (pages.length === 0) return null;

  return (
    <section
      className="bg-white py-20 text-gray-950 sm:py-28"
      aria-labelledby="latest-changes"
    >
      <Container>
        <div className="grid gap-10 px-6 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:gap-20">
          <div>
            <SectionHeading
              id="latest-changes"
              title="Latest changes."
              subtitle="Keep up with the foundation."
            />
            <Link
              to="/changelog"
              className="mt-7 inline-flex items-center gap-2 rounded-sm text-sm text-gray-600 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
            >
              Full changelog{" "}
              <ArrowRightIcon className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="space-y-8">
            {pages.map((page) => (
              <article key={page.path}>
                <time
                  dateTime={page.data.date}
                  className="text-xs text-gray-500"
                >
                  {formatDate(page.data.date)}
                </time>
                <h3 className="mt-2 text-xl font-medium tracking-tight">
                  <Link
                    to="/changelog"
                    hash={page.slugs.join('-')}
                    className="rounded-sm hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
                  >
                    {page.data.title}
                  </Link>
                </h3>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  {page.data.description}
                </p>
              </article>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}
