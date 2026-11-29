"use client";

import { useTranslations } from "use-intl";

import { type ReactNode, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";

import { createBillingView } from "@/components/dashboard/billing-model";
import { BillingPageContent } from "@/components/dashboard/billing-page-content";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publicLinks } from "@/config/public-links";
import { cn } from "@/lib/utils";
import type {
  UserBillingSubscription,
  UserStatusResponse,
} from "@/hooks/billing/use-user-status";
import type { BillingManagementTarget } from "@/services/billing/status";

const sampleStates = [
  "active",
  "trial",
  "pastDue",
  "cancelling",
  "lifetime",
  "none",
] as const;
type SampleState = (typeof sampleStates)[number];

const stateKeys = {
  active: "stateActive",
  trial: "stateTrial",
  pastDue: "statePastDue",
  cancelling: "stateCancelling",
  lifetime: "stateLifetime",
  none: "stateNone",
} as const;

// Sample credit use for the current period. The template does not record
// credit use yet, so these numbers only exist in the demo.
const sampleProjects = [
  { id: "customer-portal", label: "Customer portal", weight: 0.48 },
  { id: "launch-research", label: "Launch research", weight: 0.31 },
  { id: "commerce-studio", label: "Commerce studio", weight: 0.21 },
];

const sampleUsageTargets: Partial<
  Record<SampleState, { total: number; days: number }>
> = {
  active: { total: 42_310, days: 15 },
  trial: { total: 3_120, days: 5 },
  cancelling: { total: 61_480, days: 22 },
};

function sampleUsageDays(total: number, days: number) {
  // A fixed wave so every render shows the same numbers.
  const dayWeights = Array.from(
    { length: days },
    (_, day) => 1 + 0.45 * Math.sin(day * 1.3) + 0.25 * Math.cos(day * 2.7),
  );
  const weightSum = dayWeights.reduce((sum, weight) => sum + weight, 0);
  const start = Date.UTC(2026, 10, 16);
  const rows = dayWeights.map((dayWeight, day) => ({
    date: new Date(start + day * 86_400_000).toISOString().slice(0, 10),
    credits: Object.fromEntries(
      sampleProjects.map((project, index) => [
        project.id,
        Math.round(
          ((total * dayWeight) / weightSum) *
            project.weight *
            (1 + 0.3 * Math.sin(day * 0.9 + index * 1.7)),
        ),
      ]),
    ) as Record<string, number>,
  }));
  // Put any rounding difference on the last day so the period adds up exactly.
  const counted = rows.reduce(
    (sum, row) =>
      sum + Object.values(row.credits).reduce((a, value) => a + value, 0),
    0,
  );
  const lastRow = rows.at(-1);
  if (lastRow)
    lastRow.credits[sampleProjects[0].id] = Math.max(
      0,
      (lastRow.credits[sampleProjects[0].id] ?? 0) + total - counted,
    );
  return rows;
}

const proSubscription: UserBillingSubscription = {
  id: "sub_sample",
  provider: "stripe",
  status: "active",
  eligible: true,
  priceId: null,
  tierId: "tier-pro",
  billingPeriod: "monthly",
  cancelAtPeriodEnd: false,
  currentPeriodStart: "2026-11-16T00:00:00.000Z",
  currentPeriodEnd: "2026-12-16T00:00:00.000Z",
  fundedFrom: null,
  fundedThrough: null,
  trialEnd: null,
  reconciliationRequired: false,
  product: null,
  managementTarget: "stripe:customer",
};

function sampleStatus(state: SampleState): UserStatusResponse {
  const base = {
    email: "you@example.com",
    managementTargets: [] as BillingManagementTarget[],
    lifetimePurchase: null,
    customer: null,
  };
  const target: BillingManagementTarget = {
    id: "stripe:customer",
    provider: "stripe",
    label: "Stripe",
  };
  if (state === "none")
    return {
      authenticated: true,
      hasActiveSubscription: false,
      hasLifetimePurchase: false,
      hasPurchase: false,
      data: { ...base, subscriptions: [], subscription: null },
    };
  if (state === "lifetime")
    return {
      authenticated: true,
      hasActiveSubscription: false,
      hasLifetimePurchase: true,
      hasPurchase: true,
      data: {
        ...base,
        managementTargets: [
          { id: "polar:lifetime:sample", provider: "polar", label: "Polar" },
        ],
        lifetimePurchase: {
          provider: "polar",
          priceId: null,
          tierId: "tier-individual",
          purchasedAt: "2026-11-02T00:00:00.000Z",
        },
        subscriptions: [],
        subscription: null,
      },
    };
  const subscription: UserBillingSubscription = {
    ...proSubscription,
    ...(state === "trial" && {
      status: "trialing",
      currentPeriodEnd: "2026-11-30T00:00:00.000Z",
      trialEnd: "2026-11-30T00:00:00.000Z",
    }),
    ...(state === "pastDue" && {
      status: "past_due",
      eligible: false,
      currentPeriodEnd: "2026-11-16T00:00:00.000Z",
    }),
    ...(state === "cancelling" && { cancelAtPeriodEnd: true }),
  };
  return {
    authenticated: true,
    hasActiveSubscription: subscription.eligible,
    hasLifetimePurchase: false,
    hasPurchase: true,
    data: {
      ...base,
      managementTargets: [target],
      subscriptions: [subscription],
      subscription: subscription.eligible ? subscription : null,
    },
  };
}

export function DemoBilling() {
  const t = useTranslations("DemoBilling");
  const [state, setState] = useState<SampleState>("active");
  const [notesHidden, setNotesHidden] = useState(false);
  const view = createBillingView(sampleStatus(state));
  const usageTarget = sampleUsageTargets[state];
  const strong = (chunks: ReactNode) => (
    <b className="font-semibold text-foreground">{chunks}</b>
  );
  const code = (chunks: ReactNode) => (
    <code className="rounded bg-muted px-1 py-px font-mono text-[11.5px] text-foreground">
      {chunks}
    </code>
  );

  return (
    <BillingPageContent
      view={view}
      dateTimeZone="UTC"
      usage={
        usageTarget
          ? {
              sourceLabel: t("usageSource"),
              sourceNoun: t("usageSourceNoun"),
              sources: sampleProjects,
              days: sampleUsageDays(usageTarget.total, usageTarget.days),
              note: t("usageSampleNote"),
            }
          : undefined
      }
      portal={({ target, provider, label, variant = "outline", className }) => (
        <Button
          key={`${target}:${label ?? "manage"}`}
          size="sm"
          variant={variant}
          className={cn("w-fit", className)}
          onClick={() =>
            toast(
              t("portalPreview", {
                provider: provider === "polar" ? "Polar" : "Stripe",
              }),
            )
          }
        >
          {label ?? t("manageBilling")}
          <ArrowUpRight aria-hidden="true" />
        </Button>
      )}
      headerActions={
        <div className="flex w-full min-w-0 items-center gap-2.5 max-sm:rounded-[10px] max-sm:bg-muted/60 max-sm:px-2.5 max-sm:py-2 max-sm:ring-1 max-sm:ring-border sm:w-auto">
          <span
            id="billing-demo-state"
            className="shrink-0 text-xs text-muted-foreground"
          >
            {t("demoState")}
          </span>
          <div
            role="group"
            aria-labelledby="billing-demo-state"
            className="hidden gap-0.5 rounded-full bg-muted p-1 ring-1 ring-border ring-inset sm:inline-flex"
          >
            {sampleStates.map((sample) => (
              <button
                key={sample}
                type="button"
                aria-pressed={state === sample}
                onClick={() => setState(sample)}
                className={cn(
                  "rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                  state === sample &&
                    "bg-background text-foreground shadow-xs ring-1 ring-black/5",
                )}
              >
                {t(stateKeys[sample])}
              </button>
            ))}
          </div>
          <Select
            value={state}
            onValueChange={(value) => setState(value as SampleState)}
          >
            <SelectTrigger
              aria-labelledby="billing-demo-state"
              className="h-8 flex-1 bg-background sm:hidden"
              size="sm"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {sampleStates.map((sample) => (
                <SelectItem key={sample} value={sample}>
                  {t(stateKeys[sample])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      }
      aside={
        notesHidden ? undefined : (
          <aside
            aria-labelledby="billing-how-it-works"
            className="rounded-[14px] bg-card p-[18px] ring-1 ring-border lg:sticky lg:top-4"
          >
            <div className="flex items-center justify-between">
              <p className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.12em] text-orange-700 uppercase dark:text-orange-300">
                <span
                  aria-hidden="true"
                  className="size-1.5 rounded-full bg-orange-600"
                />
                {t("demoOnly")}
              </p>
              <button
                type="button"
                onClick={() => setNotesHidden(true)}
                className="rounded-sm text-xs text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                {t("hide")}
              </button>
            </div>
            <h2
              id="billing-how-it-works"
              className="mt-2 text-[15px] font-semibold tracking-[-0.02em]"
            >
              {t("howTitle")}
            </h2>
            <p className="mt-1.5 mb-3.5 text-[13px] leading-normal text-muted-foreground">
              {t("howIntro")}
            </p>
            <ol className="grid gap-[11px]">
              {(
                [
                  "howCheckout",
                  "howWebhook",
                  "howPage",
                  "howPortal",
                  "howConfig",
                ] as const
              ).map((step, index) => (
                <li
                  key={step}
                  className="grid grid-cols-[20px_1fr] gap-2.5 text-[13px] leading-[1.45] text-foreground/80"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-5 place-items-center rounded-full bg-orange-50 text-[11px] font-semibold text-orange-700 dark:bg-orange-950/50 dark:text-orange-300"
                  >
                    {index + 1}
                  </span>
                  <span>{t.rich(step, { b: strong, code })}</span>
                </li>
              ))}
            </ol>
            <Button
              asChild
              size="sm"
              className="mt-4 w-full bg-foreground text-background hover:bg-foreground/90"
            >
              <a href={publicLinks.templateRepository}>
                {t("viewOnGitHub")}
                <ArrowRight aria-hidden="true" />
              </a>
            </Button>
          </aside>
        )
      }
    />
  );
}
