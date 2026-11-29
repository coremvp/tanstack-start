"use client";

import { useLocale, useTranslations } from "use-intl";

import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { CreditCard, Infinity, Package, User } from "lucide-react";

import { useDashboardUser } from "@/components/dashboard/dashboard-context";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useUserStatus } from "@/hooks/billing";

type StatusCardModel = {
  detail?: ReactNode;
  icon: typeof User;
  title: string;
  value: ReactNode;
};

export function DashboardStatusCards({
  cards,
}: {
  cards: readonly StatusCardModel[];
}) {
  return (
    <div
      className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
      data-dashboard-section="account-status"
    >
      {cards.map((card) => (
        <Card className="gap-3 py-4" key={card.title}>
          <CardHeader className="gap-1 px-4">
            <CardTitle className="text-sm font-medium">{card.title}</CardTitle>
            <CardAction className="text-muted-foreground [&>svg]:size-4">
              <card.icon aria-hidden="true" />
            </CardAction>
          </CardHeader>
          <CardContent className="px-4">
            <div className="text-xl font-semibold tracking-tight">
              {card.value}
            </div>
            {card.detail}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function StatusCardsSkeleton() {
  const t = useTranslations("StatusCards");
  return (
    <div
      aria-label={t("loading")}
      className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"
      data-dashboard-section="account-status"
    >
      {[t("account"), t("lifetime"), t("subscription"), t("billing")].map(
        (title) => (
          <Card className="gap-3 py-4" key={title}>
            <CardHeader className="px-4">
              <Skeleton className="h-4 w-24" />
            </CardHeader>
            <CardContent className="px-4">
              <Skeleton className="mb-2 h-7 w-32" />
              <Skeleton className="h-4 w-20" />
            </CardContent>
          </Card>
        ),
      )}
    </div>
  );
}

export function DemoStatusCards() {
  const t = useTranslations("StatusCards");
  const locale = useLocale();
  const sampleDate = (date: string) =>
    new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(date));
  const user = useDashboardUser();

  return (
    <DashboardStatusCards
      cards={[
        {
          detail: (
            <p className="truncate text-xs text-muted-foreground">
              {user.email}
            </p>
          ),
          icon: User,
          title: t("account"),
          value: t("active"),
        },
        {
          detail: (
            <p className="text-xs text-muted-foreground">
              {t("purchased", { date: sampleDate("2026-03-14T00:00:00Z") })}
            </p>
          ),
          icon: Infinity,
          title: t("lifetime"),
          value: t("founderAccess"),
        },
        {
          detail: (
            <p className="text-xs text-muted-foreground">
              {t("renews", { date: sampleDate("2026-10-03T00:00:00Z") })}
            </p>
          ),
          icon: Package,
          title: t("subscription"),
          value: (
            <span className="flex items-center gap-2">
              Northstar Pro <Badge>{t("statusActive")}</Badge>
            </span>
          ),
        },
        {
          detail: (
            <p className="text-xs text-muted-foreground">
              {t("defaultPayment")}
            </p>
          ),
          icon: CreditCard,
          title: t("billing"),
          value: t("current"),
        },
      ]}
    />
  );
}

export function StatusCards() {
  const t = useTranslations("StatusCards");
  const locale = useLocale();
  const statusKeys: Record<
    string,
    | "statusActive"
    | "statusTrialing"
    | "statusCanceled"
    | "statusIncomplete"
    | "statusIncompleteExpired"
    | "statusPastDue"
    | "statusUnpaid"
    | "statusPaused"
  > = {
    active: "statusActive",
    trialing: "statusTrialing",
    canceled: "statusCanceled",
    incomplete: "statusIncomplete",
    incomplete_expired: "statusIncompleteExpired",
    past_due: "statusPastDue",
    unpaid: "statusUnpaid",
    paused: "statusPaused",
  };
  const { data, isLoading, error } = useUserStatus();

  if (isLoading) return <StatusCardsSkeleton />;

  if (error) {
    return (
      <DashboardStatusCards
        cards={[
          {
            detail: (
              <p className="text-xs text-destructive">{t("refreshStatus")}</p>
            ),
            icon: User,
            title: t("account"),
            value: t("unavailable"),
          },
          { icon: Infinity, title: t("lifetime"), value: t("unavailable") },
          { icon: Package, title: t("subscription"), value: t("unavailable") },
          { icon: CreditCard, title: t("billing"), value: t("unavailable") },
        ]}
      />
    );
  }

  const { authenticated, hasLifetimePurchase, data: userData } = data ?? {};
  const subscription = userData?.subscription;
  const customer = userData?.customer;
  const purchasedAt =
    userData?.lifetimePurchase?.purchasedAt ?? customer?.purchasedAt;

  return (
    <DashboardStatusCards
      cards={[
        {
          detail: userData?.email ? (
            <p className="truncate text-xs text-muted-foreground">
              {userData.email}
            </p>
          ) : undefined,
          icon: User,
          title: t("account"),
          value: authenticated ? t("active") : t("signedOut"),
        },
        {
          detail:
            hasLifetimePurchase && purchasedAt ? (
              <p className="text-xs text-muted-foreground">
                {t("purchased", {
                  date: new Date(purchasedAt).toLocaleDateString(locale),
                })}
              </p>
            ) : (
              <Link
                className="text-xs text-primary hover:underline"
                to="/pricing"
              >
                {t("viewLifetimePlans")}
              </Link>
            ),
          icon: Infinity,
          title: t("lifetime"),
          value: hasLifetimePurchase ? t("lifetimeAccess") : t("none"),
        },
        {
          detail: subscription?.currentPeriodEnd ? (
            <p className="text-xs text-muted-foreground">
              {t(subscription.cancelAtPeriodEnd ? "cancels" : "renews", {
                date: new Date(
                  subscription.currentPeriodEnd,
                ).toLocaleDateString(locale),
              })}
            </p>
          ) : (
            <Link
              className="text-xs text-primary hover:underline"
              to="/pricing/subscription"
            >
              {t("viewSubscriptionPlans")}
            </Link>
          ),
          icon: Package,
          title: t("subscription"),
          value: subscription ? (
            <span className="flex items-center gap-2">
              {subscription.product?.name || t("active")}
              <Badge
                variant={
                  subscription.status === "active" ? "default" : "secondary"
                }
              >
                {t(statusKeys[subscription.status] ?? "statusUnknown")}
              </Badge>
            </span>
          ) : (
            t("none")
          ),
        },
        {
          detail: userData?.managementTargets.length ? (
            <Link
              className="text-sm font-medium text-primary hover:underline"
              to="/dashboard/billing"
            >
              {t("billing")}
            </Link>
          ) : (
            <Link
              className="text-sm font-medium text-primary hover:underline"
              to="/pricing"
            >
              {t("getStarted")}
            </Link>
          ),
          icon: CreditCard,
          title: t("billing"),
          value: userData?.managementTargets.length
            ? t("connected")
            : t("noBilling"),
        },
      ]}
    />
  );
}
