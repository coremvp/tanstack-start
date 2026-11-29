import '@tanstack/react-start/server-only';
import { renderServerComponent } from '@tanstack/react-start/rsc';
import { getMDXComponents } from '../../mdx-components';
import { Link } from '@tanstack/react-router';

import { formatDate } from "@/components/blog/blog-card";
import { Container } from "@/components/container";
import {
  getChangelogPages,
  getChangelogReferences,
} from "@/lib/changelog-source";

function ChangelogPage() {
  const pages = getChangelogPages();

  return (
    <main className="bg-white text-gray-950">
      <Container className="pt-16 pb-24 lg:pt-24">
        <div className="mx-auto max-w-4xl">
          <header className="mb-16 max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-gray-500">
              CoreMVP for TanStack Start
            </p>
            <h1 className="mt-4 text-4xl font-medium tracking-[-0.045em] sm:text-5xl">
              Changelog
            </h1>
            <p className="mt-5 text-lg leading-8 text-gray-600">
              Features, fixes, and what to know before you update. Dates follow
              source changes; use the{" "}
              <Link
                to="/docs/$" params={{ _splat: "getting-started" }}
                className="underline underline-offset-4"
              >
                current documentation
              </Link>{" "}
              for setup.
            </p>
          </header>

          <div className="space-y-16 sm:space-y-20">
            {pages.map((page) => {
              const MDX = page.data.body;
              const anchor = page.slugs.join("-");
              const references = getChangelogReferences(page);

              return (
                <article
                  key={page.path}
                  id={anchor}
                  aria-labelledby={`${anchor}-title`}
                  className="scroll-mt-8 grid gap-4 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-10"
                >
                  <div className="pt-1 text-sm text-gray-500">
                    <time dateTime={page.data.date}>
                      {formatDate(page.data.date)}
                    </time>
                    {page.data.updated && (
                      <p className="mt-2 text-xs">
                        Updated{" "}
                        <time dateTime={page.data.updated}>
                          {formatDate(page.data.updated)}
                        </time>
                      </p>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2
                      id={`${anchor}-title`}
                      className="text-2xl font-medium tracking-tight"
                    >
                      <Link
                        to="/changelog" hash={page.slugs.join("-")}
                        className="rounded-sm hover:text-gray-600 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
                      >
                        {page.data.title}
                      </Link>
                    </h2>
                    <p className="mt-4 text-base leading-7 text-gray-600">
                      {page.data.description}
                    </p>
                    <div className="prose prose-neutral mt-5 max-w-none text-gray-600 prose-headings:font-medium prose-headings:text-gray-950 prose-a:text-gray-950 prose-a:underline-offset-4">
                      <MDX components={getMDXComponents()} />
                    </div>
                    {references.length > 0 && (
                      <nav
                        aria-label={`${page.data.title} references`}
                        className="mt-7 flex flex-wrap gap-x-8 gap-y-4 text-sm text-gray-500"
                      >
                        {references.map((group) => (
                          <div key={group.title}>
                            <p className="text-xs font-medium">{group.title}</p>
                            <ul className="mt-2 flex flex-wrap gap-3">
                              {group.urls.map((url) => (
                                <li key={url}>
                                  <a
                                    href={url}
                                    className="rounded-sm underline underline-offset-4 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
                                  >
                                    #{new URL(url).pathname.split("/").at(-1)}
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </nav>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </Container>
    </main>
  );
}

export async function renderChangelog() {
  return renderServerComponent(<ChangelogPage />);
}
