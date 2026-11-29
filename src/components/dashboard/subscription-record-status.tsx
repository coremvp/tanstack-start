"use client";

import { useTranslations } from 'use-intl';
import { DashboardStatusBadge } from "@/components/dashboard/dashboard-status-badge";
import type { SubscriptionStatus } from "@/components/dashboard/subscription-records-model";

export const subscriptionStatusMessageKeys = {
  Healthy: "healthy",
  "Trial ending": "trialEnding",
  "Past due": "pastDue",
  Canceling: "canceling",
} as const;

export function SubscriptionRecordStatus({
  status,
  textOnly = false,
}: {
  status: SubscriptionStatus;
  textOnly?: boolean;
}) {
  const t = useTranslations("SubscriptionRecordStatus");
  const label = t(subscriptionStatusMessageKeys[status]);
  if (textOnly) return label;
  return (
    <DashboardStatusBadge
      tone={
        status === "Healthy"
          ? "positive"
          : status === "Past due"
            ? "destructive"
            : status === "Trial ending"
              ? "warning"
              : "neutral"
      }
    >
      {label}
    </DashboardStatusBadge>
  );
}
