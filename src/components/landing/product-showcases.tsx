"use client";

import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  CreditCard,
  Globe,
  LoaderCircle,
  LockKeyhole,
  Search,
  ShieldCheck,
} from "lucide-react";
import { Link } from '@tanstack/react-router';
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";

import { Container } from "@/components/container";
import { SectionHeading } from "@/components/landing/section-heading";
import { BlurFade } from "@/components/ui/blur-fade";
import { cn } from "@/lib/utils";

import styles from "./product-showcases.module.css";

const demoLinks = [
  { label: "Test checkout", href: "/pricing" },
  { label: "Switch roles", href: "/demo/dashboard/organizations" },
  { label: "Sign up", href: "/signup" },
  { label: "Agent workflow", href: "/docs/features/harness" },
] as const;

function ShowcaseCard({
  title,
  href,
  description,
  children,
  wide = false,
  dark = false,
  motionOffset = 0,
}: {
  title: string;
  href: string;
  description: string;
  children: ReactNode;
  wide?: boolean;
  dark?: boolean;
  motionOffset?: number;
}) {
  return (
    <BlurFade
      inView
      delay={Math.abs(motionOffset) * 0.03}
      className={cn(
        "min-w-0",
        wide ? "lg:col-span-3" : "lg:col-span-2",
        dark && "md:col-span-2",
      )}
    >
      <Link
        to={href}
        aria-label={`${title}: ${description}`}
        style={{ "--motion-delay": `${motionOffset}s` } as CSSProperties}
        className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl outline-offset-4 transition-colors focus-visible:outline-2 focus-visible:outline-gray-950 ${dark ? "bg-[#171717] text-white" : "bg-[#f7f7f5] text-gray-950 hover:bg-[#f2f2ef]"}`}
      >
        <div
          aria-hidden="true"
          className="relative flex h-[19rem] min-w-0 items-center justify-center overflow-hidden px-6 py-4 lg:h-64 lg:py-0"
        >
          {children}
        </div>
        <div className="relative z-10 flex items-center justify-between gap-4 px-6 pb-6 pt-5 sm:px-7">
          <h3 className="text-lg font-normal tracking-tight sm:text-xl">
            {title}
          </h3>
          <span
            aria-hidden="true"
            className={`inline-flex items-center gap-2 text-sm ${dark ? "text-white/60 group-hover:text-white" : "text-gray-500 group-hover:text-gray-950"}`}
          >
            Explore{" "}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" />
          </span>
        </div>
      </Link>
    </BlurFade>
  );
}

export function AuthenticationPreview() {
  return (
    <div className="relative w-full max-w-[280px]">
      <div className="rounded-xl border border-black/5 bg-white p-4 shadow-[0_8px_32px_-16px_rgba(0,0,0,0.2)]">
        <div className="mb-4 flex items-center gap-3">
          <span className="grid size-9 place-items-center rounded-xl bg-gray-100">
            <LockKeyhole
              className={`col-start-1 row-start-1 size-4 opacity-0 ${styles.authWelcome}`}
            />
            <ShieldCheck
              className={`col-start-1 row-start-1 size-4 text-emerald-600 ${styles.authSuccess}`}
            />
          </span>
          <div>
            <div className="grid text-sm font-medium">
              <p
                className={`col-start-1 row-start-1 opacity-0 ${styles.authWelcome}`}
              >
                Welcome back
              </p>
              <p className={`col-start-1 row-start-1 ${styles.authSuccess}`}>
                Session ready
              </p>
            </div>
            <p className="mt-0.5 text-xs text-gray-500">
              Your next idea starts here.
            </p>
          </div>
        </div>
        <div className="rounded-lg border border-gray-200 px-3 py-2.5 text-xs text-gray-600">
          <span
            className={`inline-block overflow-hidden align-top whitespace-nowrap ${styles.authEmail}`}
          >
            you@example.com
          </span>
        </div>
        <div className="mt-2 rounded-lg border border-gray-200 px-3 py-2.5 text-xs tracking-[0.2em] text-gray-500">
          <span
            className={`inline-block overflow-hidden align-top whitespace-nowrap ${styles.authPassword}`}
          >
            ••••••••••
          </span>
        </div>
        <div
          className={`mt-3 flex items-center justify-center gap-2 rounded-lg bg-gray-950 py-2.5 text-xs text-white ${styles.actionPress}`}
        >
          Continue <ActionStatus />
        </div>
      </div>
    </div>
  );
}

function ActionStatus() {
  return (
    <span className="grid size-3 place-items-center">
      <ArrowRight
        className={`col-start-1 row-start-1 size-3 opacity-0 ${styles.actionArrow}`}
      />
      <span
        className={`col-start-1 row-start-1 opacity-0 ${styles.actionBusy}`}
      >
        <LoaderCircle className="size-3 animate-spin" />
      </span>
      <Check
        className={`col-start-1 row-start-1 size-3 ${styles.actionDone}`}
      />
    </span>
  );
}

export function BillingPreview() {
  return (
    <div className="w-full max-w-[290px]">
      <div className="rounded-xl border border-black/5 bg-white p-4 shadow-[0_8px_32px_-16px_rgba(0,0,0,0.2)]">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium">Your product</span>
          <CreditCard className="size-4 text-gray-400" />
        </div>
        <div className="mt-3 flex rounded-lg bg-gray-100 p-1 text-[11px]">
          <span className="flex-1 rounded-md bg-white py-1.5 text-center shadow-sm">
            One-time
          </span>
          <span className="flex-1 py-1.5 text-center text-gray-500">
            Subscription
          </span>
        </div>
        <div className="mt-3 space-y-2.5 text-xs text-gray-500">
          <div className="flex justify-between">
            <span>Checkout</span>
            <span>Stripe or Polar</span>
          </div>
          <div className="flex justify-between">
            <span>Payment event</span>
            <span className="grid text-right">
              <span
                className={`col-start-1 row-start-1 opacity-0 ${styles.billingPending}`}
              >
                Pending
              </span>
              <span
                className={`col-start-1 row-start-1 ${styles.billingVerified}`}
              >
                Verified
              </span>
            </span>
          </div>
        </div>
        <div
          className={`mt-3 flex items-center justify-between rounded-lg bg-gray-950 px-3 py-2.5 text-xs text-white ${styles.actionPress}`}
        >
          <span>Complete checkout</span>
          <ActionStatus />
        </div>
      </div>
      <div className="mx-auto mt-2 flex w-fit items-center gap-1.5 rounded-full border border-gray-200 bg-white px-3 py-1.5 text-[11px] text-gray-400">
        <span
          className={`flex items-center gap-1 text-emerald-700 ${styles.paymentStep}`}
        >
          <Check className="size-3" /> Payment
        </span>
        <span>→</span>
        <span className={`text-emerald-700 ${styles.webhookStep}`}>
          webhook
        </span>
        <span>→</span>
        <span className={`text-emerald-700 ${styles.accessStep}`}>access</span>
      </div>
    </div>
  );
}

export function DeploymentPreview() {
  return (
    <div className="w-full max-w-[510px] pt-2 font-mono text-[11px] leading-5 sm:text-xs">
      <div className="mb-4 flex items-center gap-1.5">
        <span className="size-2 rounded-full bg-[#ff6058]" />
        <span className="size-2 rounded-full bg-[#ffbd2e]" />
        <span className="size-2 rounded-full bg-[#28c840]" />
        <span className="ml-3 text-white/40">your-product / main</span>
      </div>
      <p className="text-white/90">
        <span className="text-white/40">$</span> bun run build
      </p>
      <div className="mt-3 space-y-1 text-white/50">
        {[
          ["Compiled successfully", styles.buildFirst],
          ["Type checks passed", styles.buildSecond],
          ["Static pages generated", styles.buildThird],
        ].map(([label, animation]) => (
          <p key={label} className={animation}>
            <span className="mr-2 text-emerald-400">✓</span>
            {label}
          </p>
        ))}
      </div>
      <p className={`mt-4 text-white/90 ${styles.deployCommand}`}>
        <span className="text-white/40">$</span> vercel --prod
      </p>
      <p
        className={`mt-2 flex items-center gap-2 text-emerald-400 ${styles.deployReady}`}
      >
        <span className="size-1.5 rounded-full bg-current" /> Ready for your
        next release
      </p>
    </div>
  );
}

export function DocumentationPreview() {
  return (
    <div className="grid w-full max-w-[510px] grid-cols-1 overflow-hidden rounded-xl border border-black/5 bg-white shadow-[0_8px_32px_-16px_rgba(0,0,0,0.2)] sm:grid-cols-[96px_minmax(0,1fr)] lg:grid-cols-[145px_minmax(0,1fr)]">
      <div className="hidden bg-gray-50 p-3 text-[10px] text-gray-500 sm:block lg:p-4 lg:text-[11px]">
        <p className="mb-4 flex items-center gap-1.5 font-medium text-gray-950">
          <BookOpen className="size-3.5" /> Docs
        </p>
        <div className="space-y-1">
          <p className="rounded-md bg-[#e9e9e7] px-2 py-2 text-gray-950">
            Getting started
          </p>
          <p className="px-2 py-2">Authentication</p>
          <p className="px-2 py-2">Payments</p>
          <p className="px-2 py-2">Deployment</p>
        </div>
      </div>
      <div className="min-w-0 px-4 py-5 lg:px-7 lg:py-6">
        <p className="flex items-center gap-1 text-[10px] text-gray-400">
          Docs <ChevronRight className="size-3" /> Getting started
        </p>
        <p className="mt-4 text-lg tracking-tight lg:mt-5 lg:text-xl">
          Getting started
        </p>
        <p className="mt-2 text-[11px] leading-5 text-gray-500">
          Run and build your application.
        </p>
        <div className="mt-4 flex items-center gap-1 rounded-lg bg-gray-100 p-2 font-mono text-[10px] text-gray-600 lg:mt-5 lg:gap-2 lg:p-3">
          <span className="hidden text-gray-400 sm:inline">$</span>
          <span
            className={`inline-block overflow-hidden whitespace-nowrap ${styles.docCommand}`}
          >
            bun run dev
          </span>
          <span className={`h-3 w-1.5 bg-gray-400 ${styles.cursor}`} />
        </div>
        <div className="mt-4 flex gap-2">
          <span
            className={`h-1.5 w-3/5 rounded-full bg-gray-100 ${styles.docFirst}`}
          />
          <span
            className={`h-1.5 w-1/5 rounded-full bg-gray-100 ${styles.docSecond}`}
          />
        </div>
      </div>
    </div>
  );
}

export function SeoPreview() {
  return (
    <div className="w-full max-w-[470px] lg:px-5">
      <div className="flex items-center gap-3 rounded-full border border-gray-200 bg-white px-4 py-3 text-xs text-gray-500 shadow-sm">
        <Search className="size-4" />
        <span
          className={`inline-block overflow-hidden whitespace-nowrap ${styles.searchQuery}`}
        >
          your next big idea
        </span>
      </div>
      <div
        className={`mt-3 rounded-xl bg-white p-3 shadow-[0_8px_32px_-16px_rgba(0,0,0,0.12)] lg:mt-4 lg:p-4 ${styles.searchResult}`}
      >
        <div className="flex items-center gap-2">
          <span className="flex size-7 items-center justify-center rounded-full bg-gray-100">
            <Globe className="size-3.5 text-gray-600" />
          </span>
          <div>
            <p className="text-[11px] text-gray-900">Your product</p>
            <p className="text-[10px] text-gray-400">your-domain.com</p>
          </div>
        </div>
        <p className="mt-3 text-base tracking-tight text-[#1a0dab] lg:text-lg">
          Your product, ready to discover.
        </p>
        <p className="mt-1 text-[11px] leading-5 text-gray-500">
          Page metadata, social previews, and a sitemap.
        </p>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[10px] text-gray-500 lg:mt-3">
        {[
          ["Metadata", styles.metadata],
          ["Open Graph", styles.openGraph],
          ["Sitemap", styles.sitemap],
        ].map(([label, animation]) => (
          <span
            key={label}
            className={`flex items-center gap-1.5 rounded-full border border-gray-200 bg-white px-2.5 py-1 ${animation}`}
          >
            <Check className="size-3 text-gray-400" />
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function ProductShowcases({
  showDemoLinks = false,
}: {
  showDemoLinks?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const sectionRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.05 },
    );
    if (sectionRef.current) observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      id="product-showcases"
      className="scroll-mt-24 bg-white py-12 sm:py-16"
      aria-labelledby="product-showcases-heading"
    >
      <Container>
        <div className="px-2 sm:px-6 lg:px-8">
          <div className="mb-8 flex flex-col items-start justify-between gap-5 sm:mb-10 sm:flex-row sm:items-end">
            <SectionHeading
              id="product-showcases-heading"
              title="Five essentials."
              subtitle="One connected foundation."
            />
            {showDemoLinks && (
              <nav
                aria-label="Try the demo"
                className="flex max-w-full flex-wrap items-center gap-2 sm:justify-end"
              >
                <span className="text-xs font-medium tracking-widest text-gray-400 uppercase">
                  Try
                </span>
                {demoLinks.map((link) => (
                  <Link
                    key={link.href}
                    to={link.href === "/docs/features/harness" ? "/docs/$" : link.href}
                    params={link.href === "/docs/features/harness" ? { _splat: "features/harness" } : undefined}
                    className="inline-flex h-8 items-center gap-1 rounded-full border border-black/10 bg-white px-3 text-[13px] text-gray-700 shadow-sm transition-colors hover:bg-gray-50 hover:text-gray-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-950"
                  >
                    {link.label}
                    <ArrowRight
                      aria-hidden="true"
                      className="size-3 text-gray-400"
                    />
                  </Link>
                ))}
              </nav>
            )}
          </div>
          <div
            className={`${styles.bento} grid gap-3 md:grid-cols-2 lg:grid-cols-6`}
            data-paused={!visible}
          >
            <ShowcaseCard
              title="Authentication"
              href="/signin"
              description="Explore Supabase sign-in and account flows."
            >
              <AuthenticationPreview />
            </ShowcaseCard>
            <ShowcaseCard
              title="Stripe or Polar billing"
              href="/pricing"
              description="Explore lifetime and recurring billing with Stripe or Polar."
              motionOffset={-2}
            >
              <BillingPreview />
            </ShowcaseCard>
            <ShowcaseCard
              title="Deployment"
              href="/docs/deployment"
              description="Read the deployment guides."
              dark
              motionOffset={-4}
            >
              <DeploymentPreview />
            </ShowcaseCard>
            <ShowcaseCard
              title="Documentation"
              href="/docs"
              description="Read the application documentation."
              wide
              motionOffset={-6}
            >
              <DocumentationPreview />
            </ShowcaseCard>
            <ShowcaseCard
              title="SEO"
              href="/blog/seo-before-you-ship"
              description="Read about metadata, social previews, and discoverability."
              wide
              motionOffset={-8}
            >
              <SeoPreview />
            </ShowcaseCard>
          </div>
        </div>
      </Container>
    </section>
  );
}
