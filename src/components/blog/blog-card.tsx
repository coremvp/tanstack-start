import { ArrowUpRight } from "lucide-react";
import { Link } from '@tanstack/react-router';

import { getBlogCardComposition } from "@/components/blog/open-graph/registry";

type BlogCardProps = {
  href: string;
  slug: string;
  title: string;
  date: string;
  headingLevel?: 2 | 3;
  compact?: boolean;
};

export function BlogCard({
  href,
  slug,
  title,
  date,
  headingLevel = 2,
  compact = false,
}: BlogCardProps) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  return (
    <article className="group relative flex min-w-0 flex-col">
      <Link
        to={href}
        aria-label={`Read ${title}`}
        className="block w-full rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-muted">
          {getBlogCardComposition(slug, title)}
        </div>
      </Link>

      <time dateTime={date} className="mt-5 text-sm text-gray-500">
        {formatDate(date)}
      </time>
      <Heading
        className={`mt-2 leading-snug font-normal tracking-tight text-gray-950 ${compact ? "text-base lg:text-lg" : "text-xl lg:text-2xl"}`}
      >
        <Link
          to={href}
          className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <span className="decoration-gray-300 underline-offset-4 group-hover:underline group-focus-within:underline">
            {title}
          </span>
          <ArrowUpRight
            className="ml-2 inline-block size-4 text-gray-500 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100"
            aria-hidden="true"
          />
        </Link>
      </Heading>
    </article>
  );
}

export function formatDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}
