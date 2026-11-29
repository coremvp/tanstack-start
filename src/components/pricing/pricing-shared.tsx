import {
  ArrowDown,
  ArrowRight,
  Check,
  ChevronDown,
  CreditCard,
} from "lucide-react";
import { Link, useHydrated } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Container } from "@/components/container";
import {
  LandingTechnicalField,
  LandingTechnicalSection,
} from "@/components/landing/technical-grid";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { publicLinks } from "@/config/public-links";
import { type PricingFeature } from "@/config/pricing.config";
import { cn } from "@/lib/utils";
import type { PaymentProvider, PricingCheckoutOptions } from "@/types/payments";
import { PricingProviderSelector, TestCardNumber } from "./pricing-provider";

type PricingMode = "lifetime" | "subscription";
type ComparisonTier = {
  id: string;
  name: string;
  features: readonly PricingFeature[];
  featured: boolean;
};

const guideLinkClass =
  "rounded-sm text-gray-950 underline decoration-gray-300 underline-offset-4 hover:decoration-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950";

export function PricingPageShell({
  checkout,
  mode,
  title,
  description,
  tiers,
  steps,
  controls,
  children,
}: {
  checkout: PricingCheckoutOptions;
  mode: PricingMode;
  title: string;
  description: string;
  tiers: readonly ComparisonTier[];
  steps: readonly string[];
  controls?: ReactNode;
  children: ReactNode;
}) {
  return (
    <main className="relative isolate overflow-hidden bg-white text-gray-950">
      <LandingTechnicalField />
      <LandingTechnicalSection>
        <section id="pricing" className="pb-16 pt-12 sm:pb-24 sm:pt-16">
          <Container>
            <div className="px-6 sm:px-8">
              <div className="mx-auto">
                {checkout.demoSelectorEnabled && checkout.provider ? (
                  <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
                    <div className="min-w-0 max-w-3xl lg:pt-6">
                      <h1 className="text-balance text-4xl font-normal leading-[1.08] tracking-[-0.045em] sm:text-6xl">
                        {title}
                      </h1>
                      <p className="mt-4 max-w-xl text-base leading-7 text-gray-600 sm:text-lg">
                        {description}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <PricingModeNav
                        selected={mode}
                        provider={checkout.provider}
                        className="w-full"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <p className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-gray-50 px-3 py-1 text-xs text-gray-600">
                        <CreditCard className="size-3.5" aria-hidden="true" />
                        Billing plans
                      </p>
                      <PricingModeNav selected={mode} />
                    </div>
                    <div className="mt-3 min-w-0 max-w-3xl">
                      <h1 className="text-balance text-4xl font-normal leading-[1.08] tracking-[-0.045em] sm:text-6xl">
                        {title}
                      </h1>
                      <p className="mt-4 max-w-xl text-base leading-7 text-gray-600 sm:text-lg">
                        {description}
                      </p>
                      <DemoNotice />
                    </div>
                  </>
                )}
                {controls && (
                  <div className="mt-6 flex justify-center">{controls}</div>
                )}
                {checkout.demoSelectorEnabled && checkout.provider && (
                  <div
                    className={cn(
                      "mx-auto mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2",
                      mode === "lifetime" && "max-w-5xl",
                    )}
                  >
                    <p className="inline-flex items-center gap-2 text-xs font-medium text-gray-500">
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-orange-600"
                      />
                      Test checkout · no real charges
                    </p>
                    <PricingTestPanel
                      provider={checkout.provider}
                      mode={mode}
                    />
                  </div>
                )}
                <div
                  className={cn(
                    "mx-auto grid gap-4 sm:gap-6 lg:gap-0 lg:rounded-2xl lg:border lg:border-gray-200",
                    checkout.demoSelectorEnabled && checkout.provider
                      ? "mt-2"
                      : "mt-8",
                    mode === "lifetime"
                      ? "max-w-5xl lg:grid-cols-2"
                      : "lg:grid-cols-3",
                  )}
                >
                  {children}
                </div>
                <PricingIncluded tiers={tiers} />
              </div>
              <div className="mt-8 text-center">
                <a
                  href="#compare-plans"
                  className="inline-flex items-center gap-2 rounded-sm text-sm text-gray-600 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
                >
                  Compare all features{" "}
                  <ArrowDown className="size-4" aria-hidden="true" />
                </a>
              </div>
            </div>
          </Container>
        </section>
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <PricingComparison tiers={tiers} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <BillingFlow steps={steps} />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <PricingFaq />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <PricingCustomization demo={checkout.demoSelectorEnabled} />
      </LandingTechnicalSection>
    </main>
  );
}

export function PricingModeNav({
  selected,
  provider,
  className,
}: {
  selected: PricingMode;
  provider?: PaymentProvider | null;
  className?: string;
}) {
  const modes = [
    { id: "lifetime", label: "Lifetime", href: "/pricing" },
    {
      id: "subscription",
      label: "Subscription",
      href: "/pricing/subscription",
    },
  ] as const;
  return (
    <nav
      aria-label="Pricing type"
      className={cn(
        "ml-auto grid w-48 shrink-0 grid-cols-2 rounded-full border border-orange-200 bg-orange-50/50 p-0.5",
        className,
      )}
    >
      {modes.map((mode) => (
        <Link
          key={mode.id}
          to={mode.href}
          search={provider ? { provider } : {}}
          aria-current={selected === mode.id ? "page" : undefined}
          className={cn(
            "flex h-8 min-w-0 items-center justify-center rounded-full px-2.5 text-xs leading-5 whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-700 motion-reduce:transition-none",
            selected === mode.id
              ? "bg-orange-100 font-semibold text-orange-800 hover:bg-orange-200"
              : "font-normal text-gray-600 hover:bg-orange-50 hover:text-orange-800",
          )}
        >
          {mode.label}
        </Link>
      ))}
    </nav>
  );
}

export function DemoNotice() {
  return (
    <p role="note" className="mt-4 max-w-xl text-sm leading-6 text-gray-500">
      The template includes example plans. Its source is{" "}
      <Link to={publicLinks.templateRepository} className={guideLinkClass}>
        on GitHub
      </Link>
      .
    </p>
  );
}

type PricingCardProps = {
  tierId: string;
  name: string;
  description: string;
  price: string;
  interval: string;
  billingNote: string;
  features: readonly PricingFeature[];
  featured: boolean;
  actionLabel: string;
  loading: boolean;
  disabled?: boolean;
  onAction: () => void;
};

export function PricingCard({
  tierId,
  name,
  description,
  price,
  interval,
  billingNote,
  features,
  featured,
  actionLabel,
  loading,
  disabled,
  onAction,
}: PricingCardProps) {
  // Plan cards show what differs between plans. Shared features appear once
  // under "Every plan includes" and in the comparison table.
  const planFeatures = features.filter((feature) => feature.value);
  return (
    <article
      aria-labelledby={`${tierId}-name`}
      className={cn(
        "relative flex h-full min-w-0 flex-col rounded-2xl border p-6 sm:p-7",
        featured
          ? "order-first border-gray-950 bg-gray-950 text-white shadow-2xl shadow-gray-950/20 lg:order-none lg:z-10 lg:-my-4 lg:h-auto lg:py-11"
          : "border-gray-200 bg-white lg:border-0 lg:bg-transparent",
      )}
    >
      <div className="flex min-h-7 flex-wrap items-center justify-between gap-2">
        <h2
          id={`${tierId}-name`}
          className="text-xl font-medium tracking-tight sm:text-2xl"
        >
          {name}
        </h2>
        {featured && (
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-orange-200">
            Featured
          </span>
        )}
      </div>
      <p
        className={cn(
          "mt-2 text-sm leading-6",
          featured ? "text-gray-300" : "text-gray-500",
        )}
      >
        {description}
      </p>
      <p
        id={`${tierId}-price`}
        className="mt-5 flex flex-wrap items-baseline gap-x-2 gap-y-1"
      >
        <span className="text-5xl font-normal tabular-nums tracking-[-0.05em]">
          {price}
        </span>
        <span
          className={cn(
            "text-sm",
            featured ? "text-gray-300" : "text-gray-500",
          )}
        >
          {interval}
        </span>
      </p>
      <p
        className={cn(
          "mt-2 text-sm leading-5",
          featured ? "text-gray-300" : "text-gray-500",
        )}
      >
        {billingNote}
      </p>
      <Button
        className={cn(
          "group mt-5 h-auto min-h-12 w-full rounded-full py-3 text-sm font-medium shadow-none",
          featured
            ? "bg-orange-600 text-white hover:bg-orange-700"
            : "border-gray-200 bg-white text-gray-950 hover:bg-gray-50",
        )}
        variant={featured ? "default" : "outline"}
        onClick={onAction}
        disabled={disabled || loading}
        aria-busy={loading}
        aria-describedby={`${tierId}-name ${tierId}-price`}
      >
        <span className="min-w-0 whitespace-normal">
          {loading ? "Opening checkout…" : actionLabel}
        </span>
        {!loading && !disabled && (
          <ArrowRight
            className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transform-none"
            aria-hidden="true"
          />
        )}
      </Button>
      {planFeatures.length > 0 && (
        <ul
          className={cn(
            "mt-7 space-y-3 text-sm",
            featured ? "text-gray-200" : "text-gray-700",
          )}
        >
          {planFeatures.map((feature) => (
            <li key={feature.id} className="flex gap-3 leading-5">
              <Check
                aria-hidden="true"
                className={cn(
                  "mt-0.5 size-4 shrink-0",
                  featured ? "text-orange-300" : "text-gray-400",
                )}
              />
              <span>
                <strong
                  className={cn(
                    "font-medium",
                    featured ? "text-white" : "text-gray-950",
                  )}
                >
                  {feature.value}
                </strong>{" "}
                {feature.label.toLowerCase()}
              </span>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function PricingIncluded({ tiers }: { tiers: readonly ComparisonTier[] }) {
  const [first, ...rest] = tiers;
  const included =
    first?.features.filter(
      (feature) =>
        feature.summary &&
        rest.every((tier) =>
          tier.features.some((item) => item.id === feature.id),
        ),
    ) ?? [];
  if (included.length === 0) return null;
  return (
    <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-gray-600">
      <h2 className="font-medium text-gray-950">Every plan includes</h2>
      <ul className="contents">
        {included.map((feature) => (
          <li key={feature.id} className="inline-flex items-center gap-1.5">
            <Check aria-hidden="true" className="size-4 text-orange-600" />
            {feature.href ? (
              <Link
                to={feature.href}
                className="rounded-sm decoration-gray-300 underline-offset-4 hover:text-gray-950 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
              >
                {feature.label}
              </Link>
            ) : (
              feature.label
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PricingComparison({
  tiers,
}: {
  tiers: readonly ComparisonTier[];
}) {
  const features = Array.from(
    new Map(
      tiers.flatMap((tier) =>
        tier.features.map((feature) => [feature.id, feature] as const),
      ),
    ).values(),
  );
  return (
    <section
      id="compare-plans"
      className="scroll-mt-24 py-16 sm:py-24"
      aria-labelledby="comparison-heading"
    >
      <Container>
        <div className="px-6 sm:px-8">
          <h2
            id="comparison-heading"
            className="text-3xl font-normal tracking-[-0.04em] sm:text-4xl"
          >
            Every detail, at a glance.
          </h2>
          <p className="mt-4 text-base leading-7 text-gray-500">
            See what each example plan includes.
          </p>
          <div
            role="region"
            aria-label="Plan feature comparison"
            tabIndex={0}
            className="mt-8 overflow-x-auto rounded-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
          >
            <table className="w-full min-w-[21rem] border-collapse text-left text-sm sm:min-w-[38rem]">
              <caption className="sr-only">
                Features included in each example plan
              </caption>
              <thead>
                <tr className="border-b border-gray-200">
                  <th
                    scope="col"
                    className="w-36 min-w-36 bg-white py-5 pr-6 font-normal text-gray-500 sm:sticky sm:left-0 sm:z-10 sm:w-64 sm:min-w-64"
                  >
                    Feature
                  </th>
                  {tiers.map((tier) => (
                    <th
                      key={tier.id}
                      scope="col"
                      className={cn(
                        "min-w-24 px-3 py-5 text-center font-medium sm:min-w-36 sm:px-5",
                        tier.featured && "bg-orange-50/60",
                      )}
                    >
                      {tier.name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {features.map((feature) => (
                  <tr
                    key={feature.id}
                    className="border-b border-gray-100 last:border-0"
                  >
                    <th
                      scope="row"
                      className="bg-white py-4 pr-6 font-normal text-gray-600 sm:sticky sm:left-0 sm:z-10"
                    >
                      {feature.href ? (
                        <Link
                          to={feature.href}
                          className="rounded-sm decoration-gray-300 underline-offset-4 hover:text-gray-950 hover:underline focus-visible:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
                        >
                          {feature.label}
                        </Link>
                      ) : (
                        feature.label
                      )}
                    </th>
                    {tiers.map((tier) => {
                      const included = tier.features.find(
                        (item) => item.id === feature.id,
                      );
                      return (
                        <td
                          key={tier.id}
                          className={cn(
                            "px-3 py-4 text-center sm:px-5",
                            tier.featured && "bg-orange-50/60",
                          )}
                        >
                          {included?.value ? (
                            <span className="text-gray-700 tabular-nums">
                              {included.value}
                            </span>
                          ) : included ? (
                            <>
                              <Check
                                className="mx-auto size-4 text-gray-700"
                                aria-hidden="true"
                              />
                              <span className="sr-only">Included</span>
                            </>
                          ) : (
                            <>
                              <span
                                aria-hidden="true"
                                className="text-gray-300"
                              >
                                —
                              </span>
                              <span className="sr-only">Not included</span>
                            </>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Container>
    </section>
  );
}

export function BillingFlow({ steps }: { steps: readonly string[] }) {
  return (
    <section className="py-16 sm:py-24" aria-labelledby="billing-flow-heading">
      <Container>
        <div className="px-6 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-xl">
              <h2
                id="billing-flow-heading"
                className="text-3xl font-normal tracking-[-0.04em] sm:text-4xl"
              >
                From checkout to access.
              </h2>
              <p className="mt-4 text-base leading-7 text-gray-500">
                Your payment provider confirms the payment. Saved billing state
                determines access in your app.
              </p>
            </div>
            <Link
              to={publicLinks.billingDocs}
              className="inline-flex items-center gap-2 rounded-sm text-sm text-gray-700 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950"
            >
              Explore the billing guide{" "}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <ol className="mt-10 grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step} className="relative pr-6">
                <span className="font-mono text-xs text-orange-600">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <p className="mt-3 text-base text-gray-800">{step}</p>
                {index < steps.length - 1 && (
                  <ArrowRight
                    className="absolute right-0 top-0 hidden size-4 text-gray-300 lg:block"
                    aria-hidden="true"
                  />
                )}
              </li>
            ))}
          </ol>
        </div>
      </Container>
    </section>
  );
}

function PricingFaq() {
  const questions = [
    {
      question: "What does the template include?",
      answer: (
        <>
          The template includes example prices and billing flows. The source is on{" "}
          <Link
            to={publicLinks.templateRepository}
            className={guideLinkClass}
          >
            GitHub
          </Link>
          .
        </>
      ),
    },
    {
      question: "Can I change the plans and features?",
      answer: (
        <>
          Yes. Replace the example tiers, prices, and feature lists with your
          product’s plans, then connect the matching provider catalog IDs.
          Follow the{" "}
          <Link to={publicLinks.billingDocs} className={guideLinkClass}>
            billing guide
          </Link>{" "}
          for setup.
        </>
      ),
    },
    {
      question: "What is the difference between the billing modes?",
      answer: (
        <>
          Lifetime uses a one-time payment. Subscription uses monthly or yearly
          recurring payments and includes a customer portal. Both use saved
          billing state to determine access.
        </>
      ),
    },
    {
      question: "Where can I see billing in the application?",
      answer: (
        <>
          Explore the{" "}
          <Link to="/demo/dashboard/billing" className={guideLinkClass}>
            dashboard billing preview
          </Link>{" "}
          to see the included account surface with sample data.
        </>
      ),
    },
  ];
  return (
    <section className="py-16 sm:py-24" aria-labelledby="pricing-faq-heading">
      <Container>
        <div className="grid gap-8 px-6 sm:px-8 lg:grid-cols-[0.7fr_1.3fr] lg:gap-16">
          <h2
            id="pricing-faq-heading"
            className="text-3xl font-normal tracking-[-0.04em] sm:text-4xl"
          >
            A few useful answers.
          </h2>
          <div>
            {questions.map(({ question, answer }) => (
              <details
                key={question}
                className="group border-b border-gray-200 first:border-t"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 text-base text-gray-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gray-950 [&::-webkit-details-marker]:hidden">
                  {question}
                  <span
                    aria-hidden="true"
                    className="text-xl font-light text-gray-400 transition-transform group-open:rotate-45 motion-reduce:transition-none"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-2xl pb-5 pr-8 text-sm leading-7 text-gray-500">
                  {answer}
                </p>
              </details>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function getUnavailableCheckoutLabel(checkout: PricingCheckoutOptions) {
  if (!checkout.demoSelectorEnabled || !checkout.provider) {
    return "Checkout unavailable";
  }
  return `Not available with ${providerNames[checkout.provider]}`;
}

const providerNames: Record<PaymentProvider, string> = {
  stripe: "Stripe",
  polar: "Polar",
};

function PricingCustomization({ demo }: { demo: boolean }) {
  return (
    <section
      className="py-16 sm:py-24"
      aria-labelledby="pricing-customization-heading"
    >
      <Container>
        <div className="flex flex-wrap items-center justify-between gap-8 px-6 sm:px-8">
          <div className="max-w-xl">
            <h2
              id="pricing-customization-heading"
              className="text-3xl font-normal tracking-[-0.04em] sm:text-4xl"
            >
              Make pricing your own.
            </h2>
            <p className="mt-4 text-base leading-7 text-gray-500">
              Your plans, your brand. Choose Stripe or Polar for lifetime and
              recurring billing, with checkout and access checks already
              connected.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            {demo && (
              <Button
                asChild
                className="h-12 rounded-full bg-gray-950 px-6 font-normal text-white shadow-none hover:bg-gray-800"
              >
                <Link to={publicLinks.templateRepository}>
                  View on GitHub{" "}
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </Button>
            )}
            <Button
              asChild
              variant={demo ? "outline" : "default"}
              className={cn(
                "h-12 rounded-full px-6 font-normal shadow-none",
                demo
                  ? "border-gray-200 bg-white text-gray-950 hover:bg-gray-50"
                  : "bg-gray-950 text-white hover:bg-gray-800",
              )}
            >
              <Link to={publicLinks.billingDocs}>
                Customize billing{" "}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </div>
      </Container>
    </section>
  );
}

function PricingTestPanel({
  provider,
  mode,
}: {
  provider: PaymentProvider;
  mode: PricingMode;
}) {
  const hydrated = useHydrated();
  const rows = [
    {
      label: "Provider",
      value: <PricingProviderSelector provider={provider} mode={mode} />,
    },
    { label: "Email", value: "One you can open" },
    {
      label: "Card",
      value: <TestCardNumber number="4242 4242 4242 4242" />,
    },
    { label: "Expiry", value: "Any future date" },
    { label: "CVC", value: "Any 3 digits" },
    { label: "Address", value: "123 Test St, SF, CA 94102" },
    {
      label: "Account",
      value:
        mode === "subscription" ? (
          <Link to="/signin" className={guideLinkClass}>
            Sign in first
          </Link>
        ) : (
          "Signed in or guest"
        ),
    },
    {
      label: "Then open",
      value: (
        <span className="flex gap-3 whitespace-nowrap">
          <Link to="/dashboard/billing" className={guideLinkClass}>
            Billing
          </Link>
          <Link
            to="/docs/$"
            params={{ _splat: "customization/premium-example" }}
            className={guideLinkClass}
          >
            Restricted content
          </Link>
        </span>
      ),
    },
  ];
  return (
    <div className="shrink-0">
      <Popover>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="link"
            disabled={!hydrated}
            className="group h-auto justify-start rounded-sm p-0 text-xs font-medium text-gray-600 hover:text-gray-950"
          >
            <span className="underline decoration-gray-400 underline-offset-4">
              Test payment details
            </span>
            <ChevronDown
              aria-hidden="true"
              className="size-4 shrink-0 text-gray-500 transition-transform group-data-[state=open]:rotate-180"
            />
          </Button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={8}
          aria-label="Test payment details"
          className="max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto rounded-xl border-gray-200 bg-white p-0 text-[13px] shadow-xl sm:text-sm"
        >
          <p className="px-4 py-3 text-sm leading-6 text-gray-600">
            Choose a plan, then use these test values to fill out the checkout
            form. No real card is needed.
          </p>
          <dl className="divide-y divide-gray-100 border-t border-gray-200">
            {rows.map((row) => (
              <div
                key={row.label}
                className="flex min-h-11 flex-wrap items-center justify-between gap-x-3 px-3 py-1.5 sm:px-4"
              >
                <dt className="shrink-0 text-gray-500">{row.label}</dt>
                <dd className="ml-auto min-w-0 text-right text-gray-950">
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="space-y-1 border-t border-gray-200 bg-gray-50 px-4 py-2.5 text-xs leading-5 text-gray-500">
            <p>
              <span className="font-medium text-gray-950">
                Use your own email.
              </span>{" "}
              {mode === "subscription"
                ? "Sign up and check out with an address you can open. The confirmation email arrives there after payment."
                : "Check out with an address you can open. The confirmation email arrives there after payment, and guests set up their account from it."}
            </p>
            <p role="note">
              No real charges.{" "}
              <Link to={publicLinks.templateRepository} className={guideLinkClass}>
                Template source
              </Link>
            </p>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
