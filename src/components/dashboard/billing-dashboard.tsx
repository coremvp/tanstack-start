"use client";

import { useTranslations } from "use-intl";

import { createBillingView } from "@/components/dashboard/billing-model";
import {
  BillingPageContent,
  BillingPageSkeleton,
} from "@/components/dashboard/billing-page-content";
import { BillingPortalButton } from "@/components/dashboard/billing-portal-button";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { useUserStatus } from "@/hooks/billing/use-user-status";

export function BillingDashboard() {
  const t = useTranslations("BillingDashboard");
  const { data, error, isLoading } = useUserStatus();

  if (isLoading) return <BillingPageSkeleton />;

  if (error || !data) {
    return (
      <DemoDashboardPage
        layout="focused"
        header={
          <DemoDashboardPageHeader title={t("title")} description={null} />
        }
      >
        <Alert variant="destructive">
          <AlertTitle>{t("unavailable")}</AlertTitle>
          <AlertDescription>{t("loadFailed")}</AlertDescription>
        </Alert>
      </DemoDashboardPage>
    );
  }

  return (
    <BillingPageContent
      view={createBillingView(data)}
      portal={({ target, label, variant, className }) => (
        <BillingPortalButton
          key={`${target}:${label ?? "manage"}`}
          target={target}
          label={label}
          variant={variant}
          className={className}
        />
      )}
    />
  );
}
