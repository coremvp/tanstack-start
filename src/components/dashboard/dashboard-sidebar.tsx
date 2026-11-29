"use client";

import type { ComponentProps, ReactNode } from "react";
import { forwardRef, useRef } from "react";
import {
  Building2,
  ChartArea,
  ChartNoAxesCombined,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  Database,
  Layers3,
  FolderKanban,
  Settings,
  UserRound,
} from "lucide-react";
import { Link } from '@tanstack/react-router';
import { useLocation } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';

import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

type DashboardSidebarItem = {
  disabled?: boolean;
  href: string;
  icon: typeof ChartNoAxesCombined;
  isNew?: boolean;
  label: string;
};

export type DashboardSidebarRoutes = {
  account: string;
  activity: string;
  analytics: string;
  billing: string;
  onboarding: string;
  overview: string;
  records: string;
  settings: string;
  states: string;
  organizations: string;
  organizationsDisabled?: boolean;
  projects: string;
};

export function createDashboardSidebarRoutes(
  basePath: "/dashboard" | "/demo/dashboard",
  organizations?: { disabled?: boolean; href?: string },
): DashboardSidebarRoutes {
  return {
    account: `${basePath}/account`,
    activity: `${basePath}/activity`,
    analytics: `${basePath}/analytics`,
    billing: `${basePath}/billing`,
    onboarding: `${basePath}/onboarding`,
    overview: basePath,
    records: `${basePath}/records`,
    settings: `${basePath}/settings`,
    states: `${basePath}/states`,
    organizations: organizations?.href ?? `${basePath}/organizations`,
    organizationsDisabled: organizations?.disabled,
    projects: `${basePath}/projects`,
  };
}

const DashboardSidebarLink = forwardRef<
  HTMLAnchorElement,
  ComponentProps<typeof Link>
>(function DashboardSidebarLink({ onClick, ...props }, ref) {
  const { isMobile, setOpenMobile } = useSidebar();

  return (
    <Link
      ref={ref}
      {...props}
      onClick={(event) => {
        onClick?.(event);
        if (!event.defaultPrevented && isMobile) setOpenMobile(false);
      }}
    />
  );
});

function isActive(pathname: string, href: string, overviewHref: string) {
  return href === overviewHref
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

function DashboardSidebarRail() {
  const { setOpen, toggleSidebar } = useSidebar();
  const startX = useRef<number | null>(null);
  const dragged = useRef(false);

  return (
    <SidebarRail
      onPointerDown={(event) => {
        startX.current = event.clientX;
        dragged.current = false;
        event.currentTarget.setPointerCapture(event.pointerId);
      }}
      onPointerUp={(event) => {
        if (
          startX.current !== null &&
          Math.abs(event.clientX - startX.current) > 24
        ) {
          setOpen(event.clientX > startX.current);
          dragged.current = true;
        }
        startX.current = null;
      }}
      onPointerCancel={() => {
        startX.current = null;
      }}
      onClick={(event) => {
        if (dragged.current) {
          event.preventDefault();
          dragged.current = false;
        } else {
          toggleSidebar();
        }
      }}
    />
  );
}

export type DashboardSidebarTitleKey =
  | "overview"
  | "analytics"
  | "billing"
  | "activity"
  | "records"
  | "organizations"
  | "projects"
  | "account"
  | "onboarding"
  | "settings"
  | "states";

export function getDashboardSidebarTitle(
  pathname: string,
  routes: DashboardSidebarRoutes,
  translate?: (key: DashboardSidebarTitleKey) => string,
) {
  const items: {
    href: string;
    key: DashboardSidebarTitleKey;
    label: string;
  }[] = [
    { href: routes.overview, key: "overview", label: "Overview" },
    { href: routes.analytics, key: "analytics", label: "Analytics" },
    { href: routes.billing, key: "billing", label: "Billing" },
    { href: routes.activity, key: "activity", label: "Activity" },
    { href: routes.records, key: "records", label: "Records" },
    {
      href: routes.organizations,
      key: "organizations",
      label: "Organizations",
    },
    { href: routes.projects, key: "projects", label: "Projects" },
    { href: routes.account, key: "account", label: "Account" },
    { href: routes.onboarding, key: "onboarding", label: "Onboarding" },
    { href: routes.settings, key: "settings", label: "Settings" },
    { href: routes.states, key: "states", label: "UI states" },
  ];

  const item = items.find(({ href }) =>
    isActive(pathname, href, routes.overview),
  );
  return translate
    ? translate(item?.key ?? "overview")
    : (item?.label ?? "Overview");
}

export function DashboardSidebar({
  activePathname,
  footer,
  header,
  routes,
  ...props
}: ComponentProps<typeof Sidebar> & {
  activePathname?: string;
  footer: ReactNode;
  header: ReactNode;
  routes: DashboardSidebarRoutes;
}) {
  const t = useTranslations("DashboardSidebar");
  const currentPathname = useLocation({ select: (location) => location.pathname });
  const pathname = activePathname ?? currentPathname;
  const dashboardItems: DashboardSidebarItem[] = [
    {
      href: routes.overview,
      icon: ChartNoAxesCombined,
      label: t("overview"),
    },
    {
      href: routes.projects,
      icon: FolderKanban,
      isNew: true,
      label: t("projects"),
    },
    { href: routes.analytics, icon: ChartArea, label: t("analytics") },
  ];
  const operationItems = [
    { href: routes.activity, label: t("activity") },
    { href: routes.records, label: t("records") },
  ];
  const applicationItems: DashboardSidebarItem[] = [
    {
      disabled: routes.organizationsDisabled,
      href: routes.organizations,
      icon: Building2,
      label: t("organizations"),
    },
    {
      href: routes.account,
      icon: UserRound,
      label: t("account"),
    },
    {
      href: routes.onboarding,
      icon: ClipboardCheck,
      label: t("onboarding"),
    },
    { href: routes.billing, icon: CreditCard, label: t("billing") },
    { href: routes.settings, icon: Settings, label: t("settings") },
    { href: routes.states, icon: Layers3, label: t("states") },
  ];

  return (
    <Sidebar collapsible="icon" {...props}>
      <SidebarHeader>{header}</SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("dashboard")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {dashboardItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild
                    isActive={isActive(pathname, item.href, routes.overview)}
                    tooltip={item.label}
                  >
                    <DashboardSidebarLink
                      href={item.href}
                      aria-description={
                        item.isNew ? t("newFeature") : undefined
                      }
                    >
                      <item.icon />
                      <span>{item.label}</span>
                      {item.isNew && (
                        <Badge
                          aria-hidden="true"
                          className="ml-auto rounded-full group-data-[collapsible=icon]:hidden"
                        >
                          {t("new")}
                        </Badge>
                      )}
                    </DashboardSidebarLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
              <Collapsible asChild defaultOpen className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip={t("operations")}>
                      <Database />
                      <span>{t("operations")}</span>
                      <ChevronRight className="ml-auto transition-transform duration-200 group-data-[state=open]/collapsible:rotate-90" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      {operationItems.map((item) => (
                        <SidebarMenuSubItem key={item.href}>
                          <SidebarMenuSubButton
                            asChild
                            isActive={isActive(
                              pathname,
                              item.href,
                              routes.overview,
                            )}
                          >
                            <DashboardSidebarLink href={item.href}>
                              <span>{item.label}</span>
                            </DashboardSidebarLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>{t("application")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {applicationItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton
                    asChild={!item.disabled}
                    disabled={item.disabled}
                    isActive={
                      !item.disabled &&
                      isActive(pathname, item.href, routes.overview)
                    }
                    tooltip={item.label}
                  >
                    {item.disabled ? (
                      <>
                        <item.icon />
                        <span>{item.label}</span>
                      </>
                    ) : (
                      <DashboardSidebarLink href={item.href}>
                        <item.icon />
                        <span>{item.label}</span>
                      </DashboardSidebarLink>
                    )}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>{footer}</SidebarFooter>
      {props.collapsible === "none" ? null : <DashboardSidebarRail />}
    </Sidebar>
  );
}
