"use client";

import type { ComponentProps, ReactNode } from "react";
import { forwardRef, useState } from "react";
import { Link } from '@tanstack/react-router';
import { useLocation, useRouter } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import {
  ArrowUpRight,
  Building2,
  Check,
  ChevronsUpDown,
  LogIn,
  Plus,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Toaster } from "@/components/ui/sonner";
import {
  DemoOrganizationProvider,
  demoOrganizations,
  demoPersonas,
  demoProjects,
  useDemoOrganization,
} from "@/components/dashboard/demo-organization-context";
import { DashboardAccountMenu } from "@/components/dashboard/dashboard-account-menu";
import {
  createDashboardSidebarRoutes,
  DashboardSidebar,
  getDashboardSidebarTitle,
} from "@/components/dashboard/dashboard-sidebar";
import {
  DashboardFrame,
  DashboardTopbar,
} from "@/components/dashboard/dashboard-frame";
import { DashboardContextProvider } from "@/components/dashboard/dashboard-context";
import { ProjectSelector } from "@/components/dashboard/project-selector";
import { publicLinks } from "@/config/public-links";

const demoDashboardRoutes = createDashboardSidebarRoutes("/demo/dashboard");

const DemoOrganizationLink = forwardRef<
  HTMLAnchorElement,
  ComponentProps<typeof Link>
>(function DemoOrganizationLink({ onClick, ...props }, ref) {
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

function DemoOrganizationSwitcher({
  navigateOnSelect = true,
}: {
  navigateOnSelect?: boolean;
}) {
  const t = useTranslations("DemoDashboard");
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { organization, persona, selectOrganization } = useDemoOrganization();
  const { isMobile } = useSidebar();
  const [search, setSearch] = useState("");
  const available = demoOrganizations.filter(
    (item) =>
      item.members.some((member) => member.email === persona.email) &&
      item.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu
          onOpenChange={(open) => {
            if (!open) setSearch("");
          }}
        >
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-sm border bg-background text-foreground">
                <Building2 className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {organization.name}
                </span>
                <span className="truncate text-xs">
                  {organization.plan === "Personal"
                    ? t("personal")
                    : organization.plan}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-[min(25rem,calc(100vw-1rem))] rounded-sm p-2"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <Input
              aria-label={t("findOrganization")}
              autoFocus
              className="mb-2 rounded-sm"
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
              placeholder={t("findOrganizationPlaceholder")}
              value={search}
            />
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {t("organizations")}
            </DropdownMenuLabel>
            {available.map((item) => (
              <DropdownMenuItem
                className="gap-2 p-2"
                key={item.id}
                onSelect={() => {
                  selectOrganization(item.id);
                  if (navigateOnSelect) {
                    router.navigate({ href: pathname.startsWith(demoDashboardRoutes.projects)
                        ? demoDashboardRoutes.projects
                        : demoDashboardRoutes.overview });
                  }
                }}
              >
                <div className="flex size-6 items-center justify-center rounded-sm border">
                  <Building2 className="size-3.5 shrink-0" />
                </div>
                {item.name}
                <Badge className="ml-auto" variant="secondary">
                  {item.plan === "Personal" ? t("personal") : item.plan}
                </Badge>
                {organization.id === item.id ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : null}
              </DropdownMenuItem>
            ))}
            {available.length === 0 ? (
              <DropdownMenuItem disabled>
                {t("noOrganizations")}
              </DropdownMenuItem>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="gap-2 p-2">
              <DemoOrganizationLink href={demoDashboardRoutes.organizations}>
                <div className="flex size-6 items-center justify-center rounded-sm border bg-transparent">
                  <Plus className="size-4" />
                </div>
                <span className="font-medium text-muted-foreground">
                  {t("manageOrganizations")}
                </span>
              </DemoOrganizationLink>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}

function DemoNavUser({ embedded }: { embedded: boolean }) {
  const t = useTranslations("DemoDashboard");
  const { persona, selectPersona } = useDemoOrganization();

  return (
    <DashboardAccountMenu
      accountContextControl={
        <>
          <DropdownMenuLabel className="text-xs text-muted-foreground">
            {t("viewDemoAs")}
          </DropdownMenuLabel>
          <DropdownMenuRadioGroup
            onValueChange={selectPersona}
            value={persona.id}
          >
            {demoPersonas.map((item) => (
              <DropdownMenuRadioItem key={item.id} value={item.id}>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <Badge className="capitalize" variant="outline">
                  {t(item.role)}
                </Badge>
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </>
      }
      billingHref="/demo/dashboard/billing"
      changelogAction={() => toast.info(t("changelogPreview"))}
      feedbackAction={() => toast.info(t("feedbackPreview"))}
      onSignOut={() => {
        toast.info(t("signOutPreview"));
      }}
      settingsHref="/demo/dashboard/settings"
      statusBadge={t("operational")}
      statusLabel={t("systemsNormal")}
      themeControls={!embedded}
      user={{ email: persona.email, name: persona.name }}
    />
  );
}

function DemoDashboardShell({
  children,
  embedded,
}: {
  children: ReactNode;
  embedded: boolean;
}) {
  const t = useTranslations("DemoDashboard");
  const sidebarT = useTranslations("DashboardSidebar");
  const currentPathname = useLocation({ select: (location) => location.pathname });
  const pathname = embedded ? demoDashboardRoutes.projects : currentPathname;
  const title = getDashboardSidebarTitle(pathname, demoDashboardRoutes, (key) =>
    sidebarT(key),
  );
  const { organization, projects } = useDemoOrganization();
  const selectedProject = demoProjects.find(
    (project) =>
      project.organizationId === organization.id &&
      pathname === `${demoDashboardRoutes.projects}/${project.id}`,
  );
  return (
    <DashboardFrame
      embedded={embedded}
      header={
        <DashboardTopbar
          showLanguageSelector={!embedded}
          accessory={
            embedded ? undefined : (
              <Badge className="hidden md:inline-flex" variant="outline">
                {t("sampleData")}
              </Badge>
            )
          }
          projectSelector={
            <div className="hidden min-w-0 sm:block">
              <ProjectSelector
                createHref={demoDashboardRoutes.projects}
                projects={projects}
                selectedProject={selectedProject}
              />
            </div>
          }
          actions={
            embedded ? undefined : (
              <>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="hidden sm:inline-flex"
                >
                  <Link to="/">{t("backToSite")}</Link>
                </Button>
                <Button
                  asChild
                  variant="ghost"
                  size="sm"
                  className="px-1.5 text-xs sm:px-3 sm:text-sm"
                >
                  <Link aria-label={t("signIn")} to="/signin">
                    <LogIn aria-hidden="true" className="size-4 sm:hidden" />
                    <span className="hidden sm:inline">{t("signIn")}</span>
                  </Link>
                </Button>
                <Button asChild size="sm" className="text-xs sm:text-sm">
                  <Link to={publicLinks.templateRepository}>
                    {t("viewOnGitHub")}
                    <ArrowUpRight
                      aria-hidden="true"
                      className="hidden sm:block"
                    />
                  </Link>
                </Button>
              </>
            )
          }
          title={title}
        />
      }
      sidebar={
        <DashboardSidebar
          activePathname={embedded ? demoDashboardRoutes.projects : undefined}
          collapsible={embedded ? "none" : "icon"}
          className={
            embedded
              ? "hidden h-auto shrink-0 self-stretch border-r lg:flex"
              : undefined
          }
          footer={<DemoNavUser embedded={embedded} />}
          header={<DemoOrganizationSwitcher navigateOnSelect={!embedded} />}
          routes={demoDashboardRoutes}
        />
      }
      toaster={<Toaster />}
    >
      {children}
    </DashboardFrame>
  );
}

function DemoDashboardMode({
  children,
  embedded,
}: {
  children: ReactNode;
  embedded: boolean;
}) {
  const { persona } = useDemoOrganization();

  return (
    <DashboardContextProvider
      preview
      organizationsState="ready"
      user={{ email: persona.email, name: persona.name }}
    >
      <DemoDashboardShell embedded={embedded}>{children}</DemoDashboardShell>
    </DashboardContextProvider>
  );
}

export function DemoDashboard({
  children,
  embedded = false,
}: {
  children: ReactNode;
  embedded?: boolean;
}) {
  return (
    <DemoOrganizationProvider>
      <DemoDashboardMode embedded={embedded}>{children}</DemoDashboardMode>
    </DemoOrganizationProvider>
  );
}
