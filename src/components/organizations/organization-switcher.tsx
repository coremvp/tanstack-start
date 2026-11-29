"use client";

import { useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import { useLocation, useRouter } from '@tanstack/react-router';
import { useState } from "react";
import { Building2, Check, ChevronsUpDown, Plus } from "lucide-react";

import { useOrganizationSelection } from "@/components/dashboard/organization-selection";
import { Badge } from "@/components/ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";

export function OrganizationSwitcher() {
  const t = useTranslations("OrganizationSwitcher");
  const router = useRouter();
  const pathname = useLocation({ select: (location) => location.pathname });
  const { isMobile, setOpenMobile } = useSidebar();
  const { organizations, organization, loading, error, selectOrganization } =
    useOrganizationSelection();
  const [search, setSearch] = useState("");
  const visible = organizations.filter((item) =>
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
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
              size="lg"
            >
              <div className="flex aspect-square size-8 items-center justify-center rounded-sm border bg-background text-foreground">
                <Building2 className="size-4" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">
                  {organization?.name ?? t("title")}
                </span>
                <span className="truncate text-xs capitalize">
                  {organization
                    ? t(organization.kind)
                    : loading
                      ? t("loading")
                      : t("select")}
                </span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="start"
            className="w-[min(25rem,calc(100vw-1rem))] rounded-sm p-2"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <Input
              aria-label={t("find")}
              autoFocus
              className="mb-2 rounded-sm"
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => event.stopPropagation()}
              placeholder={t("findPlaceholder")}
              value={search}
            />
            <DropdownMenuLabel className="text-xs text-muted-foreground">
              {t("title")}
            </DropdownMenuLabel>
            {loading ? (
              <DropdownMenuItem disabled>
                {t("loadingOrganizations")}
              </DropdownMenuItem>
            ) : null}
            {error ? (
              <DropdownMenuItem disabled>{error}</DropdownMenuItem>
            ) : null}
            {!loading && visible.length === 0 ? (
              <DropdownMenuItem disabled>{t("empty")}</DropdownMenuItem>
            ) : null}
            {visible.map((item) => (
              <DropdownMenuItem
                className="gap-2 p-2"
                key={item.id}
                onSelect={() => {
                  selectOrganization(item.id);
                  if (isMobile) setOpenMobile(false);
                  router.navigate({ href: pathname.startsWith("/dashboard/projects")
                      ? "/dashboard/projects"
                      : "/dashboard" });
                }}
              >
                <span className="flex size-7 items-center justify-center rounded-sm border">
                  <Building2 className="size-4" />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.name}</span>
                <Badge variant="secondary" className="capitalize">
                  {t(item.kind)}
                </Badge>
                {item.id === organization?.id ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : null}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild className="gap-2 p-2">
              <Link
                to="/dashboard/organizations"
                onClick={() => {
                  if (isMobile) setOpenMobile(false);
                }}
              >
                <Plus className="size-4" />
                {t("manage")}
              </Link>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
