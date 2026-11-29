"use client";

import type { ComponentProps } from "react";
import { LayoutDashboard } from "lucide-react";
import { Link } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';

import {
  createDashboardSidebarRoutes,
  DashboardSidebar,
} from "@/components/dashboard/dashboard-sidebar";
import type { DashboardUser } from "@/components/dashboard/dashboard-context";
import { NavUser } from "@/components/nav-user";
import { OrganizationSwitcher } from "@/components/organizations/organization-switcher";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";

function ApplicationHeader() {
  const t = useTranslations("AppSidebar");
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <SidebarMenuButton asChild size="lg" tooltip={t("application")}>
          <Link to="/dashboard">
            <LayoutDashboard />
            <span className="text-base font-semibold">{t("application")}</span>
          </Link>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

export function AppSidebar({
  organizationsReady,
  user,
  ...props
}: Omit<
  ComponentProps<typeof DashboardSidebar>,
  "footer" | "header" | "routes"
> & {
  organizationsReady: boolean;
  user: DashboardUser;
}) {
  const routes = createDashboardSidebarRoutes("/dashboard", {
    disabled: !organizationsReady,
    href: "/dashboard/organizations",
  });

  return (
    <DashboardSidebar
      footer={<NavUser user={user} />}
      header={
        organizationsReady ? <OrganizationSwitcher /> : <ApplicationHeader />
      }
      routes={routes}
      {...props}
    />
  );
}
