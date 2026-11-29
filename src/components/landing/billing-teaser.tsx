import { ArrowRight, Check, CreditCard, LockOpen, Mail } from "lucide-react";
import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { TestCardNumber } from "@/components/pricing/pricing-provider";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  ImageLogo,
  LogoPill,
  StripeLogo,
} from "@/components/landing/brand-logos";

export function BillingTeaser() {
  return (
    <section
      className="bg-white py-20 text-gray-950 sm:py-28"
      aria-labelledby="billing-demo"
    >
      <Container>
        <div className="grid gap-10 px-6 sm:px-8 lg:grid-cols-[1fr_1.4fr] lg:items-center lg:gap-16">
          <div>
            <SectionHeading
              id="billing-demo"
              title="Test the full billing flow."
              subtitle="Real checkout, test money."
            />
            <p className="mt-5 max-w-md text-base leading-7 text-gray-600">
              Try checkout and see how the template handles webhooks, confirmation email,
              and access. Choose Stripe or Polar, then continue as a guest or sign in. No real charges.
            </p>
            <div className="mt-5 inline-flex max-w-full items-center gap-2 rounded-lg bg-gray-50 py-0.5 pr-1 pl-3 text-sm ring-1 ring-black/5 sm:gap-3">
              <span className="hidden whitespace-nowrap text-gray-500 min-[360px]:inline">
                Test card
              </span>
              <TestCardNumber number="4242 4242 4242 4242" />
            </div>
            <div className="mt-7 flex flex-wrap items-center gap-x-5 gap-y-3">
              <Button
                asChild
                size="lg"
                className="h-11 rounded-full bg-gray-950 px-6 text-white hover:bg-gray-800"
              >
                <Link to="/pricing">
                  Open pricing demo
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Link
                to="/pricing/subscription"
                className="rounded-sm text-sm text-gray-600 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-orange-600"
              >
                Subscription plans
              </Link>
            </div>
          </div>
          <BillingDemoFigure />
        </div>
      </Container>
    </section>
  );
}

function BillingDemoFigure() {
  return (
    <figure className="rounded-2xl bg-[#f7f7f5] p-4 sm:p-6">
      <figcaption className="sr-only">
        A test checkout, the confirmation email, and access to the protected example in the
        billing demo.
      </figcaption>
      <div
        aria-hidden="true"
        className="mb-4 flex flex-wrap justify-center gap-2"
      >
        <LogoPill>
          <StripeLogo />
          Stripe test mode
        </LogoPill>
        <LogoPill>
          <ImageLogo src="/logos/polar.svg" />
          Polar sandbox
        </LogoPill>
      </div>
      <div
        aria-hidden="true"
        className="grid gap-4 sm:grid-cols-2 sm:grid-rows-2"
      >
        <FigureStep step="01" label="Test checkout" className="sm:row-span-2">
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium">Individual</span>
            <span className="text-sm tabular-nums">$299</span>
          </div>
          <div className="mt-3 flex rounded-lg bg-gray-100 p-1 text-[11px]">
            <span className="flex-1 rounded-md bg-white py-1.5 text-center font-medium shadow-sm">
              Stripe
            </span>
            <span className="flex-1 py-1.5 text-center text-gray-500">
              Polar
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2.5 text-xs">
            <span className="font-mono tabular-nums">4242 4242 4242 4242</span>
            <CreditCard className="size-3.5 text-gray-400" />
          </div>
          <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-gray-500">
            <span className="rounded-lg border border-gray-200 px-3 py-2.5 font-mono">
              12 / 34
            </span>
            <span className="rounded-lg border border-gray-200 px-3 py-2.5 font-mono">
              123
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between rounded-lg bg-gray-950 px-3 py-2.5 text-xs text-white">
            <span>Pay $299</span>
            <Check className="size-3.5" />
          </div>
          <p className="mt-3 text-center text-[11px] text-gray-500">
            Stripe test mode · No real charge
          </p>
        </FigureStep>
        <FigureStep step="02" label="Confirmation email">
          <div className="flex items-start gap-3">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-orange-50 text-orange-700">
              <Mail className="size-3.5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium">
                Your test purchase is confirmed
              </p>
              <p className="mt-0.5 text-[11px] leading-4 text-gray-500">
                No real charge was made.
              </p>
            </div>
          </div>
          <div className="mt-3 flex gap-2 text-[11px]">
            <span className="rounded-md bg-gray-950 px-2.5 py-1.5 text-white">
              Set Your Password
            </span>
            <span className="rounded-md border border-gray-200 px-2.5 py-1.5">
              Open Billing
            </span>
          </div>
        </FigureStep>
        <FigureStep step="03" label="Access granted">
          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Individual · Lifetime</span>
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                Active
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500">Restricted content</span>
              <span className="inline-flex items-center gap-1 text-emerald-700">
                <LockOpen className="size-3" /> Unlocked
              </span>
            </div>
          </div>
        </FigureStep>
      </div>
    </figure>
  );
}

function FigureStep({
  step,
  label,
  className,
  children,
}: {
  step: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <p className="mb-2 flex gap-2 text-[11px] text-gray-500">
        <span className="font-mono text-gray-400">{step}</span>
        {label}
      </p>
      <div className="flex-1 rounded-xl border border-black/5 bg-white p-4 shadow-[0_8px_32px_-16px_rgba(0,0,0,0.2)]">
        {children}
      </div>
    </div>
  );
}
