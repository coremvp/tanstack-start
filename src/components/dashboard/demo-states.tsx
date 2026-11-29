"use client";

import { useLocale, useTranslations } from 'use-intl';

import { CircleAlert, Inbox, Save } from "lucide-react";
import { toast } from "sonner";

import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { OrganizationAvailabilityCard } from "@/components/organizations/organization-availability-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";

export function DemoStates() {
  const t = useTranslations("DemoStates");
  const locale = useLocale();
  return (
    <DemoDashboardPage
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={t("description")}
        />
      }
    >
      <Alert>
        <CircleAlert aria-hidden />
        <AlertTitle>{t("sampleEnvironment")}</AlertTitle>
        <AlertDescription>{t("sampleDescription")}</AlertDescription>
      </Alert>
      <div className="grid items-stretch gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t("emptyTitle")}</CardTitle>
            <CardDescription>{t("emptyDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <Empty className="p-4 md:p-4">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Inbox aria-hidden />
                </EmptyMedia>
                <EmptyTitle>{t("noInvitations")}</EmptyTitle>
                <EmptyDescription>{t("inviteDescription")}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          </CardContent>
          <CardFooter className="flex flex-wrap justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t("previewAction")}
            </p>
            <Button onClick={() => toast(t("invitePreview"))} size="sm">
              {t("invite")}
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("loadingTitle")}</CardTitle>
            <CardDescription>{t("loadingDescription")}</CardDescription>
          </CardHeader>
          <CardContent
            aria-label={t("loadingLabel")}
            className="flex flex-1 flex-col justify-center gap-4"
          >
            {[1, 2, 3].map((item) => (
              <div className="flex items-center gap-3" key={item}>
                <Skeleton className="size-9 rounded-sm" />
                <div className="flex flex-1 flex-col gap-2">
                  <Skeleton className="h-4 w-2/3" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </CardContent>
          <CardFooter className="flex flex-wrap justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t("loadingFooter")}
            </p>
            <Button disabled size="sm">
              <Spinner data-icon="inline-start" />
              {t("loadingRecords")}
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("errorTitle")}</CardTitle>
            <CardDescription>{t("errorDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <Alert variant="destructive">
              <CircleAlert aria-hidden />
              <AlertTitle>{t("errorAlert")}</AlertTitle>
              <AlertDescription>{t("errorRecovery")}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="flex flex-wrap justify-between gap-3">
            <p className="text-xs text-muted-foreground">{t("errorFooter")}</p>
            <Button
              onClick={() => toast(t("retryPreview"))}
              size="sm"
              variant="outline"
            >
              {t("retry")}
            </Button>
          </CardFooter>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t("progressTitle")}</CardTitle>
            <CardDescription>{t("progressDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-1 flex-col justify-center gap-3">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span>{t("importing")}</span>
              <span className="font-medium tabular-nums">
                {new Intl.NumberFormat(locale, {
                  style: "percent",
                  maximumFractionDigits: 0,
                }).format(0.68)}
              </span>
            </div>
            <Progress value={68} aria-label={t("progressLabel")} />
          </CardContent>
          <CardFooter>
            <p className="text-xs text-muted-foreground">
              {t("progressFooter")}
            </p>
          </CardFooter>
        </Card>
        <OrganizationAvailabilityCard state="missing" />
        <Card>
          <CardHeader>
            <CardTitle>{t("actionTitle")}</CardTitle>
            <CardDescription>{t("actionDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1">
            <Alert>
              <AlertTitle>{t("actionAlert")}</AlertTitle>
              <AlertDescription>{t("actionHint")}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="flex flex-wrap justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t("previewAction")}
            </p>
            <Button onClick={() => toast(t("savePreview"))} size="sm">
              <Save data-icon="inline-start" />
              {t("save")}
            </Button>
          </CardFooter>
        </Card>
      </div>
    </DemoDashboardPage>
  );
}
