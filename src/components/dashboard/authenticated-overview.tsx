"use client";

import { useTranslations } from 'use-intl';

import { DashboardOverview } from "@/components/dashboard/demo-overview";
import { demoOverviewData } from "@/components/dashboard/demo-overview-data";
import { StatusCards } from "@/components/dashboard/status-cards";
import { Badge } from "@/components/ui/badge";

export function AuthenticatedOverview() {
  const t = useTranslations("AuthenticatedOverview");
  return (
    <DashboardOverview
      data={demoOverviewData}
      showSampleBadge
      eyebrow={<Badge variant="outline">{t("authenticatedDashboard")}</Badge>}
      status={<StatusCards />}
      title={t("title")}
    />
  );
}
