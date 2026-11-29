import { Link } from '@tanstack/react-router';
import { ArrowRight } from "lucide-react";

import { BlogCard } from "@/components/blog/blog-card";
import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { BlurFade } from "@/components/ui/blur-fade";

export function LatestBlogPosts({ posts }: { posts: {
  url: string; slugs: string[]; data: { title: string; date: string };
}[] }) {

  if (posts.length === 0) return null;

  return (
    <section
      className="bg-background py-20 text-foreground sm:py-28"
      aria-labelledby="latest-blog-posts"
    >
      <Container>
        <div className="flex flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-end sm:px-8">
          <SectionHeading
            id="latest-blog-posts"
            title="From the workbench."
            subtitle="Ideas for what comes next."
          />
          <Link
            to="/blog"
            className="group inline-flex shrink-0 items-center gap-2 rounded-sm pb-1 text-sm text-gray-500 transition-colors hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950 sm:text-base"
          >
            All posts{" "}
            <ArrowRight
              className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none"
              aria-hidden="true"
            />
          </Link>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-x-6 gap-y-10 px-6 sm:grid-cols-2 sm:px-8 lg:grid-cols-3">
          {posts.map((post, index) => (
            <BlurFade key={post.url} inView delay={index * 0.06}>
              <BlogCard
                key={post.url}
                href={`/blog/${post.slugs.join("/")}`}
                slug={post.slugs.join("/")}
                title={post.data.title}
                date={post.data.date}
                headingLevel={3}
              />
            </BlurFade>
          ))}
        </div>
      </Container>
    </section>
  );
}
