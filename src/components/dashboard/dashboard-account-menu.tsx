"use client";

import type { ComponentProps, ReactNode } from "react";
import { forwardRef } from "react";
import {
  BookOpen,
  CircleHelp,
  CreditCard,
  EllipsisVertical,
  House,
  LogOut,
  MessageCircleHeart,
  Monitor,
  Moon,
  ScrollText,
  Settings,
  Sun,
} from "lucide-react";
import { Link } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';

import type { DashboardUser } from "@/components/dashboard/dashboard-context";
import { useDashboardPicture } from "@/components/dashboard/dashboard-context";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import {
  type DashboardTheme,
  useDashboardTheme,
} from "@/hooks/use-dashboard-theme";

export const initialsFor = (name: string, email: string) => {
  const source = name.trim() || email.split("@", 1)[0] || "Account";
  const initials = source
    .split(/[\s._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

  return initials || "A";
};

const DashboardAccountLink = forwardRef<
  HTMLAnchorElement,
  ComponentProps<typeof Link>
>(function DashboardAccountLink({ onClick, ...props }, ref) {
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

type DashboardAccountMenuProps = {
  accountContextControl?: ReactNode;
  billingHref: string;
  changelogAction?: () => void;
  feedbackAction?: () => void;
  onSignOut: () => void | Promise<void>;
  settingsHref: string;
  signOutPending?: boolean;
  statusBadge: string;
  statusLabel: string;
  themeControls?: boolean;
  user: DashboardUser;
};

export function DashboardAccountMenu({
  accountContextControl,
  billingHref,
  changelogAction,
  feedbackAction,
  onSignOut,
  settingsHref,
  signOutPending = false,
  statusBadge,
  statusLabel,
  themeControls = true,
  user,
}: DashboardAccountMenuProps) {
  const t = useTranslations("DashboardAccountMenu");
  const { isMobile } = useSidebar();
  const { theme, setTheme } = useDashboardTheme(themeControls);
  const initials = initialsFor(user.name, user.email);
  const accountName = user.name.trim() || user.email;
  const picture = useDashboardPicture();

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              aria-label={t("openAccountMenu", { email: user.email })}
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              size="lg"
            >
              <Avatar className="size-8 rounded-sm">
                <AvatarImage
                  src={picture.source}
                  alt={t("profilePicture")}
                  onLoadingStatusChange={picture.onLoadingStatusChange}
                />
                <AvatarFallback className="rounded-sm">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-medium">{accountName}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {user.email}
                </span>
              </div>
              <EllipsisVertical className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-72 rounded-sm"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuItem asChild className="p-0">
                <DashboardAccountLink
                  aria-label={t("openAccountSettings", { name: accountName })}
                  className="flex w-full items-start gap-3 p-2"
                  to={settingsHref}
                >
                  <div className="grid min-w-0 flex-1 text-left leading-tight">
                    <span className="truncate font-medium">{accountName}</span>
                    <span className="truncate text-xs text-muted-foreground">
                      {user.email}
                    </span>
                  </div>
                  <Settings />
                </DashboardAccountLink>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {accountContextControl ? (
              <>
                <DropdownMenuSeparator />
                {accountContextControl}
              </>
            ) : null}
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <DropdownMenuItem
                disabled={!feedbackAction}
                onSelect={feedbackAction}
              >
                <MessageCircleHeart />
                {t("feedback")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            {themeControls ? (
              <DropdownMenuLabel className="flex items-center justify-between gap-3 font-normal">
                <span>{t("theme")}</span>
                <ToggleGroup
                  aria-label={t("dashboardTheme")}
                  onValueChange={(value) => {
                    if (value) setTheme(value as DashboardTheme);
                  }}
                  size="sm"
                  type="single"
                  value={theme}
                  variant="outline"
                >
                  <ToggleGroupItem aria-label={t("systemTheme")} value="system">
                    <Monitor />
                  </ToggleGroupItem>
                  <ToggleGroupItem aria-label={t("lightTheme")} value="light">
                    <Sun />
                  </ToggleGroupItem>
                  <ToggleGroupItem aria-label={t("darkTheme")} value="dark">
                    <Moon />
                  </ToggleGroupItem>
                </ToggleGroup>
              </DropdownMenuLabel>
            ) : null}
            <DropdownMenuGroup>
              <DropdownMenuItem asChild>
                <DashboardAccountLink to="/">
                  <House />
                  {t("homePage")}
                </DashboardAccountLink>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={!changelogAction}
                onSelect={changelogAction}
              >
                <ScrollText />
                {t("changelog")}
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <DashboardAccountLink to="/docs/reference/faq">
                  <CircleHelp />
                  {t("help")}
                </DashboardAccountLink>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <DashboardAccountLink to="/docs">
                  <BookOpen />
                  {t("docs")}
                </DashboardAccountLink>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <DashboardAccountLink to={billingHref}>
                  <CreditCard />
                  {t("billing")}
                </DashboardAccountLink>
              </DropdownMenuItem>
              <DropdownMenuItem
                disabled={signOutPending}
                onSelect={(event) => {
                  event.preventDefault();
                  void onSignOut();
                }}
              >
                <LogOut />
                {signOutPending ? t("signingOut") : t("signOut")}
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuGroup className="mt-2 px-2">
              <DropdownMenuItem
                asChild
                className={buttonVariants({
                  className:
                    "w-full cursor-pointer focus:bg-primary/90 focus:text-primary-foreground",
                })}
              >
                <DashboardAccountLink to="/pricing">
                  {t("upgradeToPro")}
                </DashboardAccountLink>
              </DropdownMenuItem>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="flex items-center justify-between gap-3 py-2 font-normal text-muted-foreground">
              <span>{statusLabel}</span>
              <Badge variant="secondary">{statusBadge}</Badge>
            </DropdownMenuLabel>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
