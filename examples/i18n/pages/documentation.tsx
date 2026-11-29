import EnglishDocumentation from "../content/en/documentation.mdx";
import FrenchDocumentation from "../content/fr/documentation.mdx";
import type { ShowcaseLocale } from "../config";
import type { ShowcaseTranslator } from "../messages";

type DocumentationPageProps = {
  locale: ShowcaseLocale;
  t: ShowcaseTranslator;
};

const contentByLocale = {
  en: EnglishDocumentation,
  fr: FrenchDocumentation,
} satisfies Record<ShowcaseLocale, typeof EnglishDocumentation>;

export function DocumentationPage({ locale, t }: DocumentationPageProps) {
  const Content = contentByLocale[locale];

  return (
    <div className="grid gap-10 lg:grid-cols-[0.65fr_1.35fr]">
      <section className="flex flex-col gap-4 lg:sticky lg:top-8 lg:self-start">
        <p className="text-sm font-semibold text-primary">
          {t("documentation.eyebrow")}
        </p>
        <h1
          className="text-3xl font-bold tracking-tight sm:text-4xl"
          data-testid="i18n-page-heading"
          data-showcase-page="documentation"
        >
          {t("documentation.title")}
        </h1>
        <p className="text-base leading-7 text-muted-foreground">
          {t("documentation.description")}
        </p>
        <p className="rounded-lg border bg-muted/40 px-3 py-2 font-mono text-xs leading-5 text-muted-foreground">
          {t("documentation.sourceLabel")}
        </p>
      </section>

      <article
        className="prose prose-neutral max-w-none rounded-xl border bg-background px-5 py-7 shadow-sm sm:px-8 sm:py-9 dark:prose-invert"
        data-testid="i18n-documentation-content"
      >
        <Content />
      </article>
    </div>
  );
}
