import { useTranslations } from 'use-intl';
import { Link } from '@tanstack/react-router';
import { ArrowRight, Building2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

export function OrganizationCollection({
  error,
  loading,
  onRetry,
  organizations,
}: {
  error?: string;
  loading: boolean;
  onRetry: () => void;
  organizations: readonly { id: string; name: string; role?: string | null }[];
}) {
  const t = useTranslations("OrganizationCollection");
  const roleLabels: Record<string, string> = {
    owner: t("owner"),
    admin: t("admin"),
    member: t("member"),
  };
  return (
    <Card aria-busy={loading}>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        {loading && organizations.length === 0 ? (
          <div aria-label={t("loading")} className="flex flex-col gap-3">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-14 w-full" />
          </div>
        ) : error && organizations.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("unavailable")}</EmptyTitle>
              <EmptyDescription>{error}</EmptyDescription>
            </EmptyHeader>
            <Button onClick={onRetry} size="sm" variant="outline">
              {t("retry")}
            </Button>
          </Empty>
        ) : organizations.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>{t("empty")}</EmptyTitle>
              <EmptyDescription>{t("emptyDescription")}</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col divide-y">
            {organizations.map((organization) => (
              <li key={organization.id}>
                <Link
                  className="flex min-w-0 items-center gap-3 rounded-sm px-1 py-3 transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  to="/dashboard/organizations/$organizationId" params={{ organizationId: organization.id }}
                >
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-sm border">
                    <Building2 aria-hidden className="size-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="break-words text-sm font-medium">
                      {organization.name}
                    </p>
                    <Badge className="mt-1 capitalize" variant="outline">
                      {roleLabels[organization.role ?? "member"] ??
                        organization.role}
                    </Badge>
                  </div>
                  <ArrowRight
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      <CardFooter className="px-4 text-xs text-muted-foreground sm:px-6">
        {loading
          ? t("loadingFooter")
          : error
            ? t("unavailableFooter")
            : t("count", { count: organizations.length })}
      </CardFooter>
    </Card>
  );
}
