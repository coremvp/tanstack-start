"use client";

import { useHydrated } from "@tanstack/react-router";

import { useTranslations } from "use-intl";

import type { FormEvent } from "react";

import { DashboardFormFooter } from "@/components/dashboard/dashboard-form-footer";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldSeparator,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";

export type ProductSettings = {
  name: string;
  description: string;
  supportEmail: string;
  currency: "usd" | "eur" | "gbp";
  timezone: "asia-manila" | "america-new-york" | "europe-london";
};

export function ProductSettingsForm({
  dirty,
  onChange,
  onReset,
  onSubmit,
  settings,
}: {
  dirty: boolean;
  onChange: (change: Partial<ProductSettings>) => void;
  onReset: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  settings: ProductSettings;
}) {
  const t = useTranslations("ProductSettingsForm");
  const hydrated = useHydrated();
  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        <form id="product-settings-form" onSubmit={onSubmit}>
          <FieldGroup className="gap-4">
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="product-name">{t("name")}</FieldLabel>
                <FieldDescription>{t("nameHint")}</FieldDescription>
              </FieldContent>
              <Field className="@md/field-group:basis-1/2 @md/field-group:shrink-0">
                <Input
                  disabled={!hydrated}
                  id="product-name"
                  onChange={(event) => onChange({ name: event.target.value })}
                  value={settings.name}
                />
              </Field>
            </Field>
            <FieldSeparator />
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="product-description">
                  {t("productDescription")}
                </FieldLabel>
                <FieldDescription>{t("descriptionHint")}</FieldDescription>
              </FieldContent>
              <Field className="@md/field-group:basis-1/2 @md/field-group:shrink-0">
                <Textarea
                  disabled={!hydrated}
                  id="product-description"
                  onChange={(event) =>
                    onChange({ description: event.target.value })
                  }
                  value={settings.description}
                />
              </Field>
            </Field>
            <FieldSeparator />
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="support-email">
                  {t("supportEmail")}
                </FieldLabel>
                <FieldDescription>{t("supportEmailHint")}</FieldDescription>
              </FieldContent>
              <Field className="@md/field-group:basis-1/2 @md/field-group:shrink-0">
                <Input
                  disabled={!hydrated}
                  id="support-email"
                  onChange={(event) =>
                    onChange({ supportEmail: event.target.value })
                  }
                  onInvalid={(event) =>
                    event.currentTarget.setCustomValidity(
                      t("invalidSupportEmail"),
                    )
                  }
                  onInput={(event) => event.currentTarget.setCustomValidity("")}
                  type="email"
                  value={settings.supportEmail}
                />
              </Field>
            </Field>
            <FieldSeparator />
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="currency">{t("currency")}</FieldLabel>
                <FieldDescription>{t("currencyHint")}</FieldDescription>
              </FieldContent>
              <Field className="@md/field-group:basis-1/2 @md/field-group:shrink-0">
                <Select
                  disabled={!hydrated}
                  onValueChange={(currency: ProductSettings["currency"]) =>
                    onChange({ currency })
                  }
                  value={settings.currency}
                >
                  <SelectTrigger className="w-full" id="currency">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="usd">{t("usd")}</SelectItem>
                      <SelectItem value="eur">{t("eur")}</SelectItem>
                      <SelectItem value="gbp">{t("gbp")}</SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </Field>
            <FieldSeparator />
            <Field orientation="responsive">
              <FieldContent>
                <FieldLabel htmlFor="reporting-timezone">
                  {t("timezone")}
                </FieldLabel>
                <FieldDescription>{t("timezoneHint")}</FieldDescription>
              </FieldContent>
              <Field className="@md/field-group:basis-1/2 @md/field-group:shrink-0">
                <Select
                  disabled={!hydrated}
                  onValueChange={(timezone: ProductSettings["timezone"]) =>
                    onChange({ timezone })
                  }
                  value={settings.timezone}
                >
                  <SelectTrigger className="w-full" id="reporting-timezone">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="asia-manila">{t("manila")}</SelectItem>
                      <SelectItem value="america-new-york">
                        {t("newYork")}
                      </SelectItem>
                      <SelectItem value="europe-london">
                        {t("london")}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <DashboardFormFooter
        disabled={!hydrated}
        formId="product-settings-form"
        onReset={onReset}
        resetDisabled={!dirty}
        status={dirty ? t("edited") : t("sample")}
        submitLabel={t("save")}
      />
    </Card>
  );
}

export function RevenueNotificationForm({
  dirty,
  onChange,
  onReset,
  onSubmit,
  weeklyDigest,
}: {
  dirty: boolean;
  onChange: (checked: boolean) => void;
  onReset: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  weeklyDigest: boolean;
}) {
  const t = useTranslations("RevenueNotificationForm");
  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        <form id="revenue-notifications-form" onSubmit={onSubmit}>
          <FieldGroup>
            <Field orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor="weekly-revenue-digest">
                  {t("weeklyDigest")}
                </FieldLabel>
                <FieldDescription>{t("weeklyHint")}</FieldDescription>
              </FieldContent>
              <Switch
                checked={weeklyDigest}
                id="weekly-revenue-digest"
                onCheckedChange={onChange}
              />
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <DashboardFormFooter
        formId="revenue-notifications-form"
        onReset={onReset}
        resetDisabled={!dirty}
        status={dirty ? t("edited") : t("sample")}
        submitLabel={t("save")}
      />
    </Card>
  );
}
