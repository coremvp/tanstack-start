"use client";

import { useTranslations } from 'use-intl';

import { useHydrated, useRouter } from '@tanstack/react-router';
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { useDashboardOrganizationsState } from "@/components/dashboard/dashboard-context";
import { useOrganizationSelection } from "@/components/dashboard/organization-selection";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";

import {
  OrganizationApiError,
  organizationRequest,
  type Organization,
} from "./api";
import { useOrganizationErrorMessage } from "./messages";
import { OrganizationAvailabilityCard } from "./organization-availability-card";
import { OrganizationCollection } from "./organization-collection";

export function OrganizationsList() {
  const t = useTranslations("OrganizationsList");
  const errorMessage = useOrganizationErrorMessage();
  const router = useRouter();
  const hydrated = useHydrated();
  const { selectOrganization } = useOrganizationSelection();
  const initialOrganizationsState = useDashboardOrganizationsState();
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{
    key: "missing" | "misconfigured" | "createFailed";
    error?: unknown;
  } | null>(null);
  const [loading, setLoading] = useState(initialOrganizationsState === "ready");
  const [loadError, setLoadError] = useState<unknown>(null);
  const pendingRef = useRef(false);
  const [organizationsState, setOrganizationsState] = useState(
    initialOrganizationsState,
  );
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(undefined);
    try {
      setOrganizations(
        await organizationRequest<Organization[]>("/api/organizations"),
      );
      setMessage(null);
    } catch (error) {
      if (
        error instanceof OrganizationApiError &&
        error.code === "organizations_schema_missing"
      ) {
        setOrganizationsState("missing");
        setMessage({ key: "missing" });
        return;
      }
      if (
        error instanceof OrganizationApiError &&
        error.code === "organizations_schema_misconfigured"
      ) {
        setOrganizationsState("misconfigured");
        setMessage({ key: "misconfigured" });
        return;
      }
      setLoadError(error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrganizationsState === "ready") {
      void load();
    }
  }, [initialOrganizationsState, load]);

  const create = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pendingRef.current) return;
    pendingRef.current = true;
    setSubmitting(true);
    setMessage(null);
    try {
      const organization = await organizationRequest<Organization>(
        "/api/organizations",
        {
          body: JSON.stringify({ name }),
          method: "POST",
        },
      );
      setName("");
      selectOrganization(organization.id);
      router.navigate({ href: `/dashboard/organizations/${organization.id}` });
    } catch (error) {
      setMessage({ key: "createFailed", error });
    } finally {
      pendingRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <DemoDashboardPage
      layout="focused"
      header={
        <DemoDashboardPageHeader
          description={t("description")}
          title={t("title")}
        />
      }
    >
      {organizationsState === "misconfigured" ? (
        <OrganizationAvailabilityCard state="misconfigured" />
      ) : organizationsState === "missing" ? (
        <OrganizationAvailabilityCard state="missing" />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{t("createTitle")}</CardTitle>
            <CardDescription>{t("ownerDescription")}</CardDescription>
          </CardHeader>
          <CardContent className="px-4 sm:px-6">
            <form id="create-organization-form" onSubmit={create}>
              <FieldGroup>
                <Field>
                  <FieldLabel htmlFor="organization-name">
                    {t("name")}
                  </FieldLabel>
                  <Input
                    disabled={!hydrated}
                    id="organization-name"
                    onInvalid={(event) =>
                      event.currentTarget.setCustomValidity(t("nameRequired"))
                    }
                    onInput={(event) =>
                      event.currentTarget.setCustomValidity("")
                    }
                    maxLength={80}
                    onChange={(event) => setName(event.target.value)}
                    required
                    value={name}
                  />
                </Field>
              </FieldGroup>
            </form>
          </CardContent>
          <CardFooter className="flex flex-wrap justify-between gap-3 px-4 sm:px-6">
            <p className="text-xs text-muted-foreground">{t("footer")}</p>
            <Button
              disabled={submitting || !hydrated}
              form="create-organization-form"
              size="sm"
              type="submit"
            >
              {submitting ? t("creating") : t("create")}
            </Button>
          </CardFooter>
        </Card>
      )}

      {message ? (
        <Alert variant="destructive">
          <AlertTitle>{t("updateFailed")}</AlertTitle>
          <AlertDescription>
            {message ? errorMessage(message.error, t(message.key)) : ""}
          </AlertDescription>
        </Alert>
      ) : null}
      {organizationsState === "ready" ? (
        <OrganizationCollection
          error={
            loadError ? errorMessage(loadError, t("loadFailed")) : undefined
          }
          loading={loading}
          onRetry={() => void load()}
          organizations={organizations}
        />
      ) : null}
    </DemoDashboardPage>
  );
}
