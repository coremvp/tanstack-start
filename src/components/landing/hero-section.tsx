import { ArrowRight, Check } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { publicLinks } from "@/config/public-links";
import { Container } from "@/components/container";
import { HeroDashboardPreview } from "@/components/landing/hero-dashboard-preview";
import styles from "./hero-section.module.css";

// Match the root hero's word stagger and 20px slide without a client runtime.
function HeroWords({
  text,
  delay,
  staggerDuration,
  underlinedWord,
}: {
  text: string;
  delay: number;
  staggerDuration: number;
  underlinedWord?: string;
}) {
  const segments = text.split(/(\s+)/);

  return segments.map((segment, index) =>
    /^\s+$/.test(segment) ? (
      segment
    ) : (
      <span
        key={index}
        data-hero-word=""
        className={`${styles.word} relative inline-block`}
        style={{
          animationDelay: `${delay + (index * staggerDuration) / segments.length}s`,
        }}
      >
        {segment}
        {segment === underlinedWord ? (
          <span
            aria-hidden="true"
            className={`${styles.underline} pointer-events-none absolute inset-x-0 -bottom-1 h-[3px] origin-left rounded-full`}
            style={{
              background:
                "linear-gradient(90deg, rgb(17 24 39 / 25%) 0%, rgb(17 24 39 / 25%) 35%, #6366f1 40%, #a855f7 45%, #ec4899 50%, #f97316 55%, #eab308 60%, rgb(17 24 39 / 25%) 65%, rgb(17 24 39 / 25%) 100%)",
              backgroundSize: "400% 100%",
            }}
          />
        ) : null}
      </span>
    ),
  );
}

const heroPillClass =
  "group inline-flex items-center gap-1.5 rounded-full border border-black/10 bg-white px-1.5 py-1 text-xs whitespace-nowrap text-gray-600 shadow-sm transition-colors hover:bg-gray-50 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950 sm:text-[13px]";

const demoFacts = [
  "No real charges",
  "Guest checkout",
  "Confirmation email",
] as const;

export function HeroSection({ billingDemo = false }: { billingDemo?: boolean }) {
  const headline = billingDemo
    ? {
        first: "Try the real app.",
        second: "Sign up and try test checkout.",
        underlined: "Try",
        pillTag: "Open source",
        pillText: "Apache-2.0 on GitHub",
      }
    : {
        first: "Build your product.",
        second: "The foundation is ready.",
        underlined: "Build",
        pillTag: "TanStack Start",
        pillText: "Meet your foundation",
      };
  const pillContent = (
    <>
      <span className="rounded-full border border-orange-300 px-1.5 py-px text-[10px] font-medium uppercase tracking-widest text-orange-700">
        <HeroWords text={headline.pillTag} delay={0} staggerDuration={0.3} />
      </span>
      <span className="font-medium text-gray-950">
        <HeroWords
          text={headline.pillText}
          delay={0.06}
          staggerDuration={0.3}
        />
      </span>
      <span className="grid size-6 place-items-center rounded-full bg-gray-100 text-gray-600 group-hover:bg-gray-200">
        <ArrowRight aria-hidden="true" className="size-3" />
      </span>
    </>
  );
  return (
    <section className="bg-white pt-12 pb-12 sm:pt-16 sm:pb-16 lg:pt-14 lg:pb-20">
      <Container>
        <div className="px-2 sm:px-6 lg:px-8">
          <div className="mx-auto flex max-w-5xl flex-col items-center text-center">
            {billingDemo ? (
              <a
                href={publicLinks.templateRepository}
                className={heroPillClass}
              >
                {pillContent}
              </a>
            ) : (
              <Link
                to="/docs/$"
                params={{ _splat: "getting-started" }}
                className={heroPillClass}
              >
                {pillContent}
              </Link>
            )}
            <h1 className="mt-7 max-w-5xl text-balance text-[clamp(2.5rem,10.3vw,4rem)] leading-[1.04] font-semibold tracking-[-0.055em] text-gray-950 sm:mt-8 sm:text-6xl lg:text-[76px]">
              <span className="sr-only">
                {headline.first} {headline.second}
              </span>
              <span aria-hidden="true" className="block text-primary">
                <HeroWords
                  text={headline.first}
                  delay={0.18}
                  staggerDuration={0.32}
                  underlinedWord={headline.underlined}
                />
              </span>
              <span aria-hidden="true" className="block text-gray-950">
                <HeroWords
                  text={headline.second}
                  delay={0.28}
                  staggerDuration={0.38}
                />
              </span>
            </h1>
            <div
              className={`mt-7 flex w-full flex-col justify-center gap-3 ${billingDemo ? "sm:flex-row" : "min-[360px]:flex-row"} sm:w-auto`}
            >
              <Button
                asChild
                size="lg"
                className="h-12 rounded-full bg-gray-950 px-4 text-white hover:bg-gray-800 sm:px-7"
              >
                <Link
                  to={billingDemo ? "/pricing" : "/demo/dashboard/projects"}
                >
                  {billingDemo ? "Try the full flow" : "Explore dashboard"}
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                size="lg"
                variant="outline"
                className="h-12 rounded-full border-0 bg-gray-100 px-4 text-gray-950 shadow-none hover:bg-gray-200 sm:px-7"
              >
                <Link
                  to={billingDemo ? "/demo/dashboard/projects" : "/docs/$"}
                  params={billingDemo ? undefined : { _splat: "getting-started" }}
                >
                  {billingDemo ? "Explore dashboard preview" : "Read the docs"}
                </Link>
              </Button>
            </div>
            {billingDemo && (
              <ul className="mt-5 flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm leading-6 text-gray-600">
                {demoFacts.map((fact) => (
                  <li key={fact} className="inline-flex items-center gap-1.5">
                    <Check
                      aria-hidden="true"
                      className="size-4 text-gray-400"
                    />
                    {fact}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <HeroDashboardPreview clearIntro={billingDemo} />
        </div>
      </Container>
    </section>
  );
}
