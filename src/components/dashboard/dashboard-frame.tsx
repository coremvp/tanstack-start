"use client";

import type { CSSProperties, ReactNode } from "react";
import { useLocale, useTranslations } from "use-intl";
import { cn } from "@/lib/utils";
import styles from "./dashboard-frame.module.css";
import { LanguageSelector } from "@/components/dashboard/language-selector";

import { Separator } from "@/components/ui/separator";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

export function DashboardTopbar({
  actions,
  accessory,
  projectSelector,
  showLanguageSelector = true,
  title,
}: {
  actions?: ReactNode;
  accessory?: ReactNode;
  projectSelector?: ReactNode;
  showLanguageSelector?: boolean;
  title: ReactNode;
}) {
  const t = useTranslations("DashboardAccessibility");
  return (
    <header className="flex h-(--header-height) shrink-0 items-center justify-between gap-3 border-b bg-canvas px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <SidebarTrigger className="-ml-1 shrink-0" />
        <Separator orientation="vertical" className="h-4" />
        <Breadcrumb aria-label={t("breadcrumb")} className="min-w-0 flex-1">
          <BreadcrumbList className="flex-nowrap">
            {projectSelector ? (
              <>
                <BreadcrumbItem className="min-w-0 max-w-full">
                  {projectSelector}
                </BreadcrumbItem>
                <BreadcrumbSeparator className="hidden sm:block" />
              </>
            ) : null}
            <BreadcrumbItem className="hidden min-w-0 sm:inline-flex">
              <BreadcrumbPage className="truncate">{title}</BreadcrumbPage>
            </BreadcrumbItem>
          </BreadcrumbList>
        </Breadcrumb>
      </div>
      <div className="flex shrink-0 items-center justify-end gap-2">
        {accessory}
        {showLanguageSelector ? <LanguageSelector /> : null}
        {actions}
      </div>
    </header>
  );
}

export function DashboardFrame({
  children,
  embedded = false,
  header,
  notice,
  sidebar,
  toaster,
}: {
  children: ReactNode;
  embedded?: boolean;
  header: ReactNode;
  notice?: ReactNode;
  sidebar: ReactNode;
  toaster?: ReactNode;
}) {
  const locale = useLocale();
  const t = useTranslations("DashboardAccessibility");
  const Inset = embedded ? "div" : SidebarInset;
  return (
    <SidebarProvider
      lang={locale}
      labels={{
        title: t("navigation"),
        description: t("navigationDescription"),
        toggle: t("toggleNavigation"),
        close: t("close"),
      }}
      keyboardShortcut={!embedded}
      className={cn(
        "bg-sidebar [&_[data-sidebar=menu-button]]:rounded-sm [&_[data-slot=badge]]:rounded-sm [&_[data-slot=button]]:rounded-sm [&_[data-slot=card]]:rounded-sm [&_[data-slot=input]]:rounded-sm",
        embedded &&
          "relative min-h-0 [&_[data-slot=sidebar-content]]:overflow-visible [&_[data-slot=sidebar-trigger]]:hidden [&_[data-slot=separator]]:hidden",
      )}
      style={
        {
          "--header-height": "3.5rem",
          "--sidebar-width": embedded ? "14rem" : "16rem",
        } as CSSProperties
      }
    >
      {sidebar}
      <Inset
        data-slot="sidebar-inset"
        className={cn(
          "overflow-hidden",
          embedded && "relative flex min-w-0 flex-1 flex-col bg-background",
        )}
      >
        {header}
        <div
          data-slot="dashboard-canvas"
          className={cn(
            styles.panels,
            "flex min-h-0 flex-1 flex-col bg-canvas",
            embedded && "overflow-visible",
          )}
        >
          {notice ? (
            <div className="px-4 pt-4 md:px-6 md:pt-6">{notice}</div>
          ) : null}
          {children}
        </div>
      </Inset>
      {toaster}
    </SidebarProvider>
  );
}
