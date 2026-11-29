import { Link } from "@tanstack/react-router";

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { BlurFade } from "@/components/ui/blur-fade";

const questions = (billingDemo: boolean) =>
  [
    [
      "What is included in the foundation?",
      <>
        One Next.js application with authentication, billing, a dashboard, Docs,
        Blog, and a project CLI. Explore the{" "}
        <Link to="/docs/$" params={{ _splat: 'features' }} className="underline underline-offset-4">
          feature guides
        </Link>{" "}
        to see how they fit together.
      </>,
    ],
    [
      "Is this a hosted service or source code?",
      <>
        You receive the source code and run it in your own provider accounts.
        Follow the{" "}
        <Link to="/docs/$" params={{ _splat: 'deployment' }} className="underline underline-offset-4">
          managed deployment guide
        </Link>{" "}
        to publish the application.
      </>,
    ],
    [
      "How does billing work?",
      <>
        Choose Stripe or Polar in your app’s configuration for lifetime
        purchases and monthly or yearly subscriptions. Verified webhooks connect
        payments to saved access. The{" "}
        <Link to="/pricing" className="underline underline-offset-4">
          pricing demo
        </Link>{" "}
        uses example plans.{" "}
        {billingDemo && (
          <>
            Choose Stripe test mode or Polar sandbox, then try a lifetime
            purchase or{" "}
            <Link
              to="/pricing/subscription"
              className="underline underline-offset-4"
            >
              subscription
            </Link>
            . No real charges. Create an account first to keep your demo access
            and open{" "}
            <Link
              to="/dashboard/billing"
              className="underline underline-offset-4"
            >
              Billing
            </Link>{" "}
            after checkout.{" "}
          </>
        )}
        Follow the{" "}
        <Link
          to="/docs/$" params={{ _splat: 'features/payments' }}
          className="underline underline-offset-4"
        >
          Stripe setup
        </Link>{" "}
        or{" "}
        <Link
          to="/docs/$" params={{ _splat: 'features/polar' }}
          className="underline underline-offset-4"
        >
          Polar setup
        </Link>{" "}
        to connect your own provider account.
      </>,
    ],
    [
      "Can I customize the product and design?",
      <>
        Yes. Change the routes, components, styles, copy, plans, and product
        logic in your codebase. Start with the{" "}
        <Link
          to="/docs/$" params={{ _splat: 'customization' }}
          className="underline underline-offset-4"
        >
          customization guide
        </Link>
        .
      </>,
    ],
    [
      "What do I need before launch?",
      <>
        Connect your provider accounts, configure the application, and verify
        authentication and billing on your deployed URL. The{" "}
        <Link
          to="/docs/$" params={{ _splat: 'deployment/vercel' }}
          className="underline underline-offset-4"
        >
          Vercel guide
        </Link>{" "}
        walks through the setup and launch checks.
      </>,
    ],
  ] as const;

export function FaqSection({ billingDemo = false }: { billingDemo?: boolean }) {
  return (
    <section
      className="bg-muted/35 py-20 sm:py-28"
      aria-labelledby="faq-heading"
    >
      <Container>
        <div className="grid gap-8 px-6 sm:px-8 lg:grid-cols-[0.65fr_1.35fr] lg:gap-16">
          <div>
            <p className="text-sm font-semibold tracking-[0.16em] text-muted-foreground uppercase">
              FAQ
            </p>
            <SectionHeading
              id="faq-heading"
              className="mt-4"
              title="Good questions."
              subtitle="Clear answers."
            />
          </div>
          <BlurFade inView delay={0.1} className="grid border-y border-border">
            {questions(billingDemo).map(
              ([question, answer]) => (
                <details
                  key={question}
                  className="group border-b border-border last:border-b-0"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 text-left text-sm font-medium text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    {question}
                    <span
                      aria-hidden="true"
                      className="flex size-6 shrink-0 items-center justify-center rounded-full border border-border text-base font-normal transition-transform group-open:rotate-45 motion-reduce:transition-none"
                    >
                      +
                    </span>
                  </summary>
                  <p className="max-w-2xl pb-4 pr-10 text-sm leading-6 text-muted-foreground">
                    {answer}
                  </p>
                </details>
              ),
            )}
          </BlurFade>
        </div>
      </Container>
    </section>
  );
}
