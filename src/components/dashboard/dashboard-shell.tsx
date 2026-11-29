"use client";

import { useTranslations } from 'use-intl';

import { AppSidebar } from "@/components/app-sidebar";
import {
  DashboardContextProvider,
  type DashboardOrganizationsState,
  type DashboardUser,
} from "@/components/dashboard/dashboard-context";
import { DashboardFrame } from "@/components/dashboard/dashboard-frame";
import { OrganizationSelectionProvider } from "@/components/dashboard/organization-selection";
import { SiteHeader } from "@/components/site-header";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Toaster } from "@/components/ui/sonner";

export type { DashboardOrganizationsState, DashboardUser };

export function DashboardShell({
  children,
  organizationsState,
  user,
}: Readonly<{
  children: React.ReactNode;
  organizationsState: DashboardOrganizationsState;
  user: DashboardUser;
}>) {
  const t = useTranslations("DashboardShell");
  const notice =
    organizationsState === "misconfigured" ? (
      <Alert variant="destructive">
        <AlertTitle>{t("organizationsAttention")}</AlertTitle>
        <AlertDescription>{t("organizationsMigration")}</AlertDescription>
      </Alert>
    ) : undefined;

  return (
    <DashboardContextProvider
      organizationsState={organizationsState}
      user={user}
    >
      <OrganizationSelectionProvider>
        <DashboardFrame
          header={<SiteHeader />}
          notice={notice}
          sidebar={
            <AppSidebar
              organizationsReady={organizationsState === "ready"}
              user={user}
            />
          }
          toaster={<Toaster />}
        >
          {children}
        </DashboardFrame>
      </OrganizationSelectionProvider>
    </DashboardContextProvider>
  );
}
