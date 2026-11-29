import '@tanstack/react-start/server-only';
import { renderServerComponent } from '@tanstack/react-start/rsc';
import { getMDXComponents } from '../../mdx-components';
import { AnchorProvider } from "fumadocs-core/toc";
import { ArrowLeft } from "lucide-react";
import { Link } from '@tanstack/react-router';
import { notFound } from '@tanstack/react-router';

import { Container } from "@/components/container";
import {
  getBlogPage,
  isBlogPageIndexable,
} from "@/lib/blog-source";
import { createNoIndexMetadata, createPublicMetadata, getAbsoluteUrl } from "@/lib/seo";

import { ShareButtons } from "@/components/blog/share-buttons";
import { TableOfContents } from "@/components/blog/toc";

const AUTHOR_URL = "https://github.com/antoineross";
const AUTHOR_BIO =
  "I build CoreMVP and write about the problems I run into, the decisions I make, and what I learn along the way.";

function BlogPostContent({ page }: { page: NonNullable<ReturnType<typeof getBlogPage>> }) {
  const MDX = page.data.body;
  const canonicalArticleUrl = getAbsoluteUrl(page.url);
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": canonicalArticleUrl,
    inLanguage: "en",
    headline: page.data.title,
    description: page.data.description,
    datePublished: page.data.date,
    dateModified: page.data.updated ?? page.data.date,
    ...(page.data.author
      ? { author: { "@type": "Organization", name: page.data.author } }
      : {}),
    mainEntityOfPage: canonicalArticleUrl,
  };
  const breadcrumbStructuredData = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "@id": `${canonicalArticleUrl}#breadcrumb`,
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: getAbsoluteUrl("/"),
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Blog",
        item: getAbsoluteUrl("/blog"),
      },
      {
        "@type": "ListItem",
        position: 3,
        name: page.data.title,
        item: canonicalArticleUrl,
      },
    ],
  };
  return (
    <main className="min-h-[calc(100vh-5rem)] bg-white text-gray-900">
      <Container className="relative z-10 w-full pt-12 pb-24">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(breadcrumbStructuredData),
          }}
        />

        <AnchorProvider toc={page.data.toc}>
          <div className="w-full xl:grid xl:grid-cols-[minmax(0,48rem)_13rem] xl:justify-center xl:gap-12">
            <article className="mx-auto w-full min-w-0 max-w-3xl space-y-8">
              <Link
                to="/blog"
                className="inline-flex items-center gap-2 text-sm text-gray-600 transition-colors hover:text-gray-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
              >
                <ArrowLeft className="size-4" aria-hidden="true" />
                Back to blogs
              </Link>
              <header className="space-y-3">
                <h1 className="text-4xl font-semibold tracking-tight text-gray-900 sm:text-5xl">
                  {page.data.title}
                </h1>
                <p className="text-lg text-gray-700">{page.data.description}</p>
                <div className="flex flex-wrap items-center gap-3 text-sm text-gray-700">
                  {page.data.author ? (
                    <span>
                      By{" "}
                      <a
                        href={AUTHOR_URL}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium underline decoration-gray-300 underline-offset-4 hover:decoration-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                      >
                        {page.data.author}
                      </a>
                    </span>
                  ) : null}
                  {page.data.author ? <span aria-hidden="true">•</span> : null}
                  <span>
                    Published{" "}
                    <time dateTime={page.data.date}>
                      {formatDate(page.data.date)}
                    </time>
                  </span>
                  {page.data.updated ? (
                    <>
                      <span aria-hidden="true">•</span>
                      <span>
                        Updated{" "}
                        <time dateTime={page.data.updated}>
                          {formatDate(page.data.updated)}
                        </time>
                      </span>
                    </>
                  ) : null}
                </div>
                <ShareButtons
                  url={canonicalArticleUrl}
                  title={page.data.title}
                />
              </header>

              <div className="prose prose-lg min-w-0 max-w-none">
                <MDX components={getMDXComponents()} />
              </div>

              <section aria-labelledby="article-author" className="pt-2">
                <p
                  id="article-author"
                  className="text-sm font-normal text-gray-500"
                >
                  About the author
                </p>
                <p className="mt-2 text-sm leading-6 text-gray-600">
                  <a
                    href={AUTHOR_URL}
                    target="_blank"
                    rel="noreferrer"
                    className="font-normal text-gray-900 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-orange-500"
                  >
                    I&apos;m Antoine.
                  </a>{" "}
                  {AUTHOR_BIO}
                </p>
              </section>
            </article>

            {page.data.toc.length > 0 ? (
              <aside className="sticky top-20 hidden self-start xl:block">
                <TableOfContents toc={page.data.toc} />
              </aside>
            ) : null}
          </div>
        </AnchorProvider>
      </Container>
    </main>
  );
}

function formatDate(date: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(date));
}

export async function renderBlogPost(slug: string) {
  const page = getBlogPage(slug);
  if (!page) throw notFound();
  const head = !isBlogPageIndexable(slug)
    ? createNoIndexMetadata(page.data.title, page.data.description)
    : createPublicMetadata({title: page.data.title, description: page.data.description ?? '', path: page.url, image: null});
  if (isBlogPageIndexable(slug)) {
    head.meta = head.meta.map(tag => 'property' in tag && tag.property === 'og:type'
      ? { ...tag, content: 'article' } : tag);
    head.meta.push(
      {property: 'og:image', content: getAbsoluteUrl(page.url + '/opengraph-image')},
      {property: 'og:image:type', content: 'image/png'},
      {property: 'og:image:width', content: '1200'},
      {property: 'og:image:height', content: '630'},
      {property: 'og:image:alt', content: page.data.title},
      {name: 'twitter:image', content: getAbsoluteUrl(page.url + '/twitter-image')},
      {name: 'twitter:image:type', content: 'image/png'},
      {name: 'twitter:image:width', content: '1200'},
      {name: 'twitter:image:height', content: '630'},
      {name: 'twitter:image:alt', content: page.data.title},
    );
  }
  return { head, content: await renderServerComponent(<BlogPostContent page={page} />) };
}
