"use client";

import { useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import { useLayoutEffect, useState } from "react";

import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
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
import { Skeleton } from "@/components/ui/skeleton";

import { organizationRequest } from "./api";
import { useOrganizationErrorMessage } from "./messages";

type AcceptedMembership = {
  organizationId: string;
};

export function AcceptInvitation() {
  const t = useTranslations("AcceptInvitation");
  const errorMessage = useOrganizationErrorMessage();
  const [state, setState] = useState<"accepting" | "failed" | "succeeded">(
    "accepting",
  );
  const [requestError, setRequestError] = useState<unknown>(null);
  const message =
    state === "accepting"
      ? t("accepting")
      : state === "succeeded"
        ? t("accepted")
        : errorMessage(requestError, t("invalid"));
  const [organizationId, setOrganizationId] = useState("");

  useLayoutEffect(() => {
    const parameters = new URLSearchParams(window.location.hash.slice(1));
    const token = parameters.get("token");

    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`,
    );

    if (!token) {
      void Promise.resolve().then(() => {
        setState("failed");
      });
      return;
    }

    void organizationRequest<AcceptedMembership>(
      "/api/organization-invitations/accept",
      { body: JSON.stringify({ token }), method: "POST" },
    )
      .then((membership) => {
        setOrganizationId(membership.organizationId);
        setState("succeeded");
      })
      .catch((error: unknown) => {
        setState("failed");
        setRequestError(error);
      });
  }, []);

  return (
    <DemoDashboardPage
      layout="focused"
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={t("description")}
        />
      }
    >
      <Card>
        <CardHeader>
          <CardTitle>
            {state === "succeeded" ? t("joined") : t("invite")}
          </CardTitle>
          <CardDescription>{t("emailDescription")}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          {state === "accepting" ? (
            <div className="flex flex-col gap-3">
              <p aria-live="polite" className="text-sm text-muted-foreground">
                {message}
              </p>
              <Skeleton className="h-12 w-full" />
            </div>
          ) : (
            <Alert variant={state === "failed" ? "destructive" : "default"}>
              <AlertTitle>
                {state === "failed" ? t("unable") : t("ready")}
              </AlertTitle>
              <AlertDescription>{message}</AlertDescription>
            </Alert>
          )}
          {state === "failed" ? (
            <p className="text-sm text-muted-foreground">{t("recovery")}</p>
          ) : null}
        </CardContent>
        <CardFooter className="flex flex-wrap justify-between gap-3">
          <p className="text-xs text-muted-foreground">{t("footer")}</p>
          {state === "succeeded" && organizationId ? (
            <Button asChild size="sm">
              <Link to="/dashboard/organizations/$organizationId" params={{ organizationId: organizationId }}>
                {t("open")}
              </Link>
            </Button>
          ) : state === "failed" ? (
            <Button asChild size="sm" variant="outline">
              <Link to="/dashboard/organizations">{t("organizations")}</Link>
            </Button>
          ) : null}
        </CardFooter>
      </Card>
    </DemoDashboardPage>
  );
}
