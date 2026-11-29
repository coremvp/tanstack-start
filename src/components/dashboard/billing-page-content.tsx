"use client";

import { useLocale, useTranslations } from "use-intl";

import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";

import type {
  BillingAlert,
  BillingCycle,
  BillingFact,
  BillingProvider,
  BillingTone,
  BillingView,
} from "@/components/dashboard/billing-model";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import {
  type BillingUsage,
  BillingUsagePanel,
} from "@/components/dashboard/billing-usage";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

/** Renders a button that opens the billing portal for one billing account. */
export type BillingPortalAction = (props: {
  target: string;
  provider: BillingProvider;
  label?: string;
  variant?: "default" | "outline";
  className?: string;
}) => ReactNode;

const providerNames = { stripe: "Stripe", polar: "Polar" } as const;

const providerMark: Record<BillingProvider, string> = {
  stripe: "rounded-[3px] bg-[#635bff]",
  polar: "rounded-full bg-foreground",
};

const providerText: Record<BillingProvider, string> = {
  stripe: "text-[#635bff] dark:text-[#a5a0ff]",
  polar: "text-foreground",
};

const tierNameKeys = {
  "tier-individual": "tierIndividual",
  "tier-enterprise": "tierTeam",
  "tier-starter": "tierStarter",
  "tier-pro": "tierPro",
  "tier-business": "tierBusiness",
} as const;

const statusKeys = {
  active: "statusActive",
  trialing: "statusTrialing",
  canceled: "statusCanceled",
  incomplete: "statusIncomplete",
  incomplete_expired: "statusIncompleteExpired",
  past_due: "statusPastDue",
  unpaid: "statusUnpaid",
  paused: "statusPaused",
  lifetime: "statusLifetime",
} as const;

const cycleKeys = {
  monthly: "cycleMonthly",
  yearly: "cycleYearly",
  lifetime: "cycleLifetime",
} as const;

const priceKeys = {
  monthly: "priceMonthly",
  yearly: "priceYearly",
  lifetime: "priceLifetime",
} as const;

const alertKeys = {
  pastDue: ["alertPastDueTitle", "alertPastDueBody"],
  pastDueLocked: ["alertPastDueLockedTitle", "alertPastDueLockedBody"],
  incomplete: ["alertIncompleteTitle", "alertIncompleteBody"],
  expired: ["alertExpiredTitle", "alertExpiredBody"],
  paused: ["alertPausedTitle", "alertPausedBody"],
  canceled: ["alertCanceledTitle", "alertCanceledBody"],
  cancelling: ["alertCancellingTitle", "alertCancellingBody"],
  cancellingUndated: [
    "alertCancellingUndatedTitle",
    "alertCancellingUndatedBody",
  ],
  cancellingLocked: ["alertCancellingLockedTitle", "alertCancellingLockedBody"],
  noAccess: ["alertNoAccessTitle", "alertNoAccessBody"],
  trial: ["alertTrialTitle", "alertTrialBody"],
} as const;

const factKeys = {
  renews: "factRenews",
  trialEnds: "factTrialEnds",
  accessUntil: "factAccessUntil",
  paidThrough: "factPaidThrough",
  periodEnds: "factPeriodEnds",
  purchased: "factPurchased",
  pending: "factPaidThrough",
  cycle: "factCycle",
  provider: "factProvider",
} as const;

const cancelKeys = {
  renewal: ["cancelHintRenewal", "cancelRenewal"],
  trial: ["cancelHintTrial", "cancelTrial"],
  stopRenewal: ["cancelHintStopRenewal", "cancelStopRenewal"],
  pastDue: ["cancelHintPastDue", "cancelPastDue"],
} as const;

const stateActionKeys = {
  fixPayment: "fixPayment",
  addCard: "addCard",
  resume: "resumePlan",
} as const;

const statusPill: Record<BillingTone, string> = {
  ok: "bg-positive/10 text-positive",
  info: "bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300",
  warn: "bg-warning/10 text-warning",
  bad: "bg-destructive/10 text-destructive",
  neutral: "bg-muted text-muted-foreground",
};

const alertTone: Record<BillingAlert["tone"], string> = {
  info: "bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950/40 dark:text-blue-200 dark:ring-blue-900",
  warn: "bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:ring-amber-900",
  bad: "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-200 dark:ring-red-900",
};

const panelClass = "rounded-xl border bg-card text-card-foreground";

function useBillingFormat(timeZone?: string) {
  const locale = useLocale();
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone,
    }).format(new Date(value));
  const shortDate = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      timeZone,
    }).format(new Date(value));
  const currency = (value: string) => {
    const amount = Number(value.replace(/[$,]/g, ""));
    return Number.isFinite(amount)
      ? new Intl.NumberFormat(locale, {
          style: "currency",
          currency: "USD",
          maximumFractionDigits: 2,
          minimumFractionDigits: 0,
        }).format(amount)
      : value;
  };
  return { date, shortDate, currency };
}

function BillingSection({
  title,
  description,
  section,
  children,
}: {
  title: string;
  description: string;
  section: string;
  children: ReactNode;
}) {
  const id = `billing-${section}`;
  return (
    <section
      aria-labelledby={id}
      data-dashboard-section={section}
      className="grid gap-3 border-b py-6 first:pt-1 last:border-b-0 md:grid-cols-[12.5rem_minmax(0,1fr)] md:gap-6"
    >
      <div>
        <h2 id={id} className="text-sm font-semibold">
          {title}
        </h2>
        <p className="mt-1 text-[13px] leading-normal text-muted-foreground">
          {description}
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-3">{children}</div>
    </section>
  );
}

export function BillingPageSkeleton() {
  const t = useTranslations("BillingPageContent");
  return (
    <DemoDashboardPage
      aria-label={t("loading")}
      layout="focused"
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={t("description")}
        />
      }
    >
      {["plan", "payments", "cancel"].map((section) => (
        <div
          key={section}
          data-dashboard-section={section}
          className="grid gap-3 border-b py-6 first:pt-1 last:border-b-0 md:grid-cols-[12.5rem_minmax(0,1fr)] md:gap-6"
        >
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-4 w-40" />
          </div>
          <Skeleton className="h-32 w-full rounded-xl" />
        </div>
      ))}
    </DemoDashboardPage>
  );
}

export function BillingPageContent({
  view,
  portal,
  plansHref = "/pricing",
  dateTimeZone,
  headerActions,
  aside,
  usage,
}: {
  view: BillingView;
  portal: BillingPortalAction;
  plansHref?: string;
  /** Set for fixed sample dates so server and browser render the same day. */
  dateTimeZone?: string;
  headerActions?: ReactNode;
  aside?: ReactNode;
  /**
   * Credits used in the current period. The template does not record credit
   * use yet, so only the demo passes this; the section stays hidden otherwise.
   */
  usage?: BillingUsage;
}) {
  const t = useTranslations("BillingPageContent");
  const format = useBillingFormat(dateTimeZone);
  const { plan, alert, cancel } = view;
  const portalProvider = view.portalProvider;
  const isSubscription = plan?.kind === "subscription";

  const planName = plan
    ? (plan.productName ??
      (plan.tierId && plan.tierId in tierNameKeys
        ? t(tierNameKeys[plan.tierId as keyof typeof tierNameKeys])
        : t(plan.kind === "lifetime" ? "lifetimePlan" : "subscriptionPlan")))
    : null;

  const factValue = (fact: BillingFact) => {
    switch (fact.kind) {
      case "pending":
        return t("paymentPending");
      case "cycle":
        return t(cycleKeys[fact.cycle]);
      case "provider":
        return (
          <span className="flex items-center gap-1.5">
            <i
              aria-hidden="true"
              className={cn("size-3", providerMark[fact.provider])}
            />
            {providerNames[fact.provider]}
          </span>
        );
      default:
        return format.date(fact.date);
    }
  };

  const statusLabel = (status: string) =>
    status in statusKeys
      ? t(statusKeys[status as keyof typeof statusKeys])
      : t("statusUnknown");

  const accessFact = view.facts.find((fact) => fact.kind === "accessUntil");
  const planStatus =
    plan && alert?.kind === "cancelling" && accessFact && "date" in accessFact
      ? t("statusCancels", { date: format.shortDate(accessFact.date) })
      : plan
        ? statusLabel(plan.status)
        : null;

  const priceLabel = (price: { amount: string; cycle: BillingCycle }) =>
    t(priceKeys[price.cycle], { amount: format.currency(price.amount) });

  const trialFact = view.facts.find((fact) => fact.kind === "trialEnds");
  const planLine = (() => {
    if (!plan?.price) return null;
    const price = priceLabel(plan.price);
    if (plan.kind === "lifetime") return `${price} · ${t("noteNeverRenews")}`;
    if (trialFact && "date" in trialFact)
      return t("noteTrial", {
        date: format.shortDate(trialFact.date),
        price,
      });
    if (plan.status === "past_due" || plan.status === "unpaid")
      return `${price} · ${t("notePaymentFailed")}`;
    if (
      alert?.kind.startsWith("cancelling") ||
      plan.status === "canceled" ||
      plan.status === "incomplete_expired"
    )
      return `${price} · ${t("noteWillNotRenew")}`;
    return `${price} · ${t(
      plan.price.cycle === "yearly" ? "noteBilledYearly" : "noteBilledMonthly",
    )}`;
  })();

  const viewPlans = (className?: string) => (
    <Button asChild size="sm" className={className}>
      <Link to={plansHref}>{t("viewPlans")}</Link>
    </Button>
  );

  const stateAction =
    view.stateAction === "viewPlans"
      ? viewPlans()
      : view.stateAction && view.portalTarget
        ? portal({
            target: view.portalTarget,
            provider: portalProvider,
            label: t(stateActionKeys[view.stateAction]),
            variant: "default",
          })
        : null;
  const changePlan =
    view.canChangePlan && view.portalTarget
      ? portal({
          target: view.portalTarget,
          provider: portalProvider,
          label: t("changePlan"),
        })
      : null;

  const creditAllowance = Number(
    view.features
      .find((feature) => feature.id === "credits")
      ?.value?.replace(/,/g, ""),
  );
  const usagePeriodFact = view.facts.find(
    (fact) =>
      fact.kind === "renews" ||
      fact.kind === "trialEnds" ||
      fact.kind === "accessUntil",
  );
  const usagePanel =
    usage &&
    plan?.hasAccess &&
    creditAllowance > 0 &&
    usagePeriodFact &&
    "date" in usagePeriodFact ? (
      <BillingUsagePanel
        usage={usage}
        allowance={creditAllowance}
        periodEnd={usagePeriodFact.date}
        ends={usagePeriodFact.kind === "accessUntil"}
        timeZone={dateTimeZone}
      />
    ) : null;

  const portalChips = isSubscription
    ? [
        t("chipPaymentMethod"),
        t("chipInvoices"),
        t("chipBillingAddress"),
        ...(cancel ? [t("chipCancel")] : []),
      ]
    : [t("chipInvoices"), t("chipBillingAddress")];

  const content = (
    <div className="flex min-w-0 flex-col">
      <BillingSection
        section="plan"
        title={t("planTitle")}
        description={t("planDescription")}
      >
        {alert ? (
          <div
            role="status"
            className={cn(
              "rounded-[10px] px-3.5 py-2.5 text-[13px] leading-[1.45] ring-1 ring-inset",
              alertTone[alert.tone],
            )}
          >
            <b className="font-semibold">
              {t(alertKeys[alert.kind][0], {
                date: alert.date ? format.shortDate(alert.date) : "",
              })}
            </b>{" "}
            {t(alertKeys[alert.kind][1], {
              plan: planName ?? "",
              provider: providerNames[portalProvider],
            })}
          </div>
        ) : null}
        {plan ? (
          <div className={cn(panelClass, "p-5")}>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <p className="text-2xl font-semibold tracking-[-0.03em]">
                    {planName}
                  </p>
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium",
                      statusPill[plan.tone],
                    )}
                  >
                    {plan.tone === "ok" ? (
                      <span
                        aria-hidden="true"
                        className="size-1.5 rounded-full bg-current"
                      />
                    ) : null}
                    {planStatus}
                  </span>
                </div>
                {planLine ? (
                  <p className="mt-1 text-sm text-muted-foreground tabular-nums">
                    {planLine}
                  </p>
                ) : null}
              </div>
              {changePlan || stateAction ? (
                <div className="flex flex-wrap gap-2 max-sm:w-full max-sm:*:flex-1">
                  {changePlan}
                  {stateAction}
                </div>
              ) : null}
            </div>
            {view.facts.length > 0 ? (
              <dl className="mt-[18px] grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-3">
                {view.facts.map((fact) => (
                  <div key={fact.kind}>
                    <dt className="text-xs text-muted-foreground">
                      {t(factKeys[fact.kind])}
                    </dt>
                    <dd className="mt-0.5 text-sm font-semibold tabular-nums">
                      {factValue(fact)}
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
          </div>
        ) : (
          <div className={cn(panelClass, "px-5 py-7 text-center")}>
            <p className="text-base font-semibold">{t("noPlanTitle")}</p>
            <p className="mt-1.5 mb-3.5 text-sm text-muted-foreground">
              {t("noPlanBody")}
            </p>
            {viewPlans()}
          </div>
        )}
      </BillingSection>

      {usagePanel ? (
        <BillingSection
          section="usage-period"
          title={t("usagePeriodTitle")}
          description={t("usagePeriodDescription")}
        >
          {usagePanel}
        </BillingSection>
      ) : null}

      {view.portalTarget ? (
        <BillingSection
          section="payments"
          title={t("paymentsTitle")}
          description={t("paymentsDescription", {
            provider: providerNames[portalProvider],
          })}
        >
          <div
            className={cn(
              panelClass,
              "flex flex-wrap items-center justify-between gap-4 px-5 py-[18px]",
            )}
          >
            <div className="min-w-0">
              <p
                className={cn(
                  "flex items-center gap-2 text-sm font-semibold",
                  providerText[portalProvider],
                )}
              >
                <i
                  aria-hidden="true"
                  className={cn("size-3.5", providerMark[portalProvider])}
                />
                {t("portalTitle", { provider: providerNames[portalProvider] })}
              </p>
              <ul
                aria-label={t("portalIncludes")}
                className="mt-2.5 flex flex-wrap gap-1.5"
              >
                {portalChips.map((chip) => (
                  <li
                    key={chip}
                    className="rounded-md bg-muted px-2 py-0.5 text-xs text-foreground/80"
                  >
                    {chip}
                  </li>
                ))}
              </ul>
            </div>
            {portal({
              target: view.portalTarget,
              provider: portalProvider,
              variant: "default",
              className: "bg-foreground text-background hover:bg-foreground/90",
            })}
          </div>
          {view.accounts.length > 0 ? (
            <div
              className={cn(
                panelClass,
                "flex flex-wrap items-center gap-3 p-4",
              )}
              aria-label={t("billingAccounts")}
              role="group"
            >
              <p className="mr-auto text-sm font-medium">
                {t("billingAccounts")}
              </p>
              {view.accounts.map((account) =>
                portal({
                  target: account.id,
                  provider: account.provider,
                  label: t("openProvider", {
                    provider: providerNames[account.provider],
                  }),
                }),
              )}
            </div>
          ) : null}
        </BillingSection>
      ) : null}

      {view.subscriptions.length > 0 ? (
        <BillingSection
          section="subscriptions"
          title={t("allSubscriptions")}
          description={t("allSubscriptionsDescription")}
        >
          <div className={cn(panelClass, "overflow-hidden")}>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">{t("subscription")}</TableHead>
                  <TableHead>{t("provider")}</TableHead>
                  <TableHead>{t("state")}</TableHead>
                  <TableHead className="pr-5">{t("access")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {view.subscriptions.map((subscription) => (
                  <TableRow key={`${subscription.provider}:${subscription.id}`}>
                    <TableCell className="pl-5">
                      {subscription.product?.name ?? t("subscriptionPlan")}
                      {subscription.billingPeriod
                        ? ` · ${t(cycleKeys[subscription.billingPeriod])}`
                        : ""}
                    </TableCell>
                    <TableCell>
                      {providerNames[subscription.provider]}
                    </TableCell>
                    <TableCell>{statusLabel(subscription.status)}</TableCell>
                    <TableCell className="pr-5">
                      {subscription.eligible ? t("unlocked") : t("locked")}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </BillingSection>
      ) : null}

      {cancel && view.portalTarget ? (
        <BillingSection
          section="cancel"
          title={t("cancelTitle")}
          description={t(cancelKeys[cancel.kind][0])}
        >
          <div
            className={cn(
              panelClass,
              "flex flex-col items-start gap-3 px-5 py-4 text-[13px] text-muted-foreground",
            )}
          >
            <p>
              {t(cancelKeys[cancel.kind][1], {
                date: cancel.date ? format.date(cancel.date) : "",
              })}
            </p>
            {portal({
              target: view.portalTarget,
              provider: portalProvider,
              label: t("cancelSubscription"),
              className:
                "text-destructive hover:bg-destructive/5 hover:text-destructive",
            })}
          </div>
        </BillingSection>
      ) : null}
    </div>
  );

  return (
    <DemoDashboardPage
      layout={aside ? "split" : "focused"}
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={t("description")}
          actions={headerActions}
          actionsAlign="start"
        />
      }
    >
      {aside ? (
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
          {content}
          {aside}
        </div>
      ) : (
        content
      )}
    </DemoDashboardPage>
  );
}
