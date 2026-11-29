"use client";

import { Link, useHydrated } from "@tanstack/react-router";
import { useLocation } from "@tanstack/react-router";
import { useTranslations } from "use-intl";
import { useState } from "react";
import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function ProjectSelector({
  createHref,
  error,
  loading,
  loadingMore,
  onLoadMore,
  projects,
  selectedProject,
}: {
  createHref: string;
  error?: boolean;
  loading?: boolean;
  loadingMore?: boolean;
  onLoadMore?: () => void;
  projects: { id: string; name: string }[];
  selectedProject?: { id: string; name: string };
}) {
  const t = useTranslations("ProjectSelector");
  const hydrated = useHydrated();
  const pathname = useLocation({ select: (location) => location.pathname });
  const [search, setSearch] = useState("");
  const projectId = pathname.startsWith(`${createHref}/`)
    ? pathname.slice(createHref.length + 1).split("/")[0]
    : null;
  const selected =
    (selectedProject?.id === projectId ? selectedProject : undefined) ??
    projects.find((project) => project.id === projectId);
  const visible = projects.filter((project) =>
    project.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  return (
    <DropdownMenu onOpenChange={(open) => !open && setSearch("")}>
      <DropdownMenuTrigger asChild>
        <Button
          disabled={!hydrated}
          aria-label={t("projectLabel", {
            name: selected?.name ?? t("allProjects"),
          })}
          className="min-w-0 max-w-full gap-2 border-0 bg-transparent px-2 shadow-none data-[state=open]:bg-accent sm:max-w-52"
          size="sm"
          variant="ghost"
        >
          <span className="truncate">{selected?.name ?? t("allProjects")}</span>
          <ChevronsUpDown className="size-3.5 shrink-0" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        className="w-[min(22rem,calc(100vw-1rem))] rounded-sm p-2"
      >
        <div className="relative mb-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            aria-label={t("findProject")}
            autoFocus
            className="rounded-sm pl-9"
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => event.stopPropagation()}
            placeholder={t("findProjectPlaceholder")}
            value={search}
          />
        </div>
        <DropdownMenuLabel className="text-xs text-muted-foreground">
          {t("projects")}
        </DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <Link to={createHref}>
            {t("allProjects")}
            {projectId === null ? <Check className="ml-auto size-4" /> : null}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <div className="max-h-[min(20rem,calc(100vh-15rem))] overflow-y-auto">
          {loading ? (
            <DropdownMenuItem disabled>{t("loading")}</DropdownMenuItem>
          ) : error && projects.length === 0 ? (
            <DropdownMenuItem disabled>{t("loadError")}</DropdownMenuItem>
          ) : projects.length === 0 ? (
            <DropdownMenuItem disabled>
              {t("organizationEmpty")}
            </DropdownMenuItem>
          ) : visible.length === 0 ? (
            <DropdownMenuItem disabled>
              {onLoadMore ? t("loadedNoMatch") : t("noMatch")}
            </DropdownMenuItem>
          ) : (
            visible.map((project) => (
              <DropdownMenuItem asChild key={project.id}>
                <Link to="." href={`${createHref}/${project.id}`}>
                  <span className="truncate">{project.name}</span>
                  {project.id === projectId ? (
                    <Check className="ml-auto size-4" />
                  ) : null}
                </Link>
              </DropdownMenuItem>
            ))
          )}
        </div>
        {onLoadMore ? (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              disabled={loadingMore}
              onSelect={(event) => {
                event.preventDefault();
                onLoadMore();
              }}
            >
              {loadingMore ? t("loadingMore") : t("loadMore")}
            </DropdownMenuItem>
          </>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild className="gap-2 p-2">
          <Link to={createHref}>
            <Plus className="size-4" />
            {t("manageProjects")}
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
