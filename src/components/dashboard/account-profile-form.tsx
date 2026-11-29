"use client";

import { useTranslations } from 'use-intl';
import { useHydrated } from '@tanstack/react-router';

import { type FormEvent, useRef, useState } from "react";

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
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";

export type AccountProfileField = "name" | "email";

export function AccountProfileForm({
  disabled,
  field,
  onSubmit,
  pending,
  preview,
  value,
}: {
  disabled: boolean;
  field: AccountProfileField;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  pending: boolean;
  preview: boolean;
  value: string;
}) {
  const t = useTranslations("AccountProfileForm");
  const hydrated = useHydrated();
  const formDisabled = disabled || !hydrated;
  const formRef = useRef<HTMLFormElement>(null);
  const [edited, setEdited] = useState(false);
  const isName = field === "name";
  const formId = `account-${field}-form`;
  const inputId = isName ? "fullName" : "accountEmail";

  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>
          {isName ? t("personalDetails") : t("emailAddress")}
        </CardTitle>
        <CardDescription>
          {isName ? t("nameDescription") : t("emailDescription")}
        </CardDescription>
      </CardHeader>
      <CardContent className="px-4 sm:px-6">
        <form id={formId} onSubmit={onSubmit} ref={formRef}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor={inputId}>
                {isName ? t("name") : t("email")}
              </FieldLabel>
              <Input
                autoComplete={isName ? "name" : "email"}
                defaultValue={value}
                disabled={formDisabled}
                id={inputId}
                name={isName ? "fullName" : "email"}
                onChange={(event) => setEdited(event.target.value !== value)}
                onInvalid={
                  isName
                    ? undefined
                    : (event) =>
                        event.currentTarget.setCustomValidity(
                          t(
                            event.currentTarget.validity.valueMissing
                              ? "emailRequired"
                              : "invalidEmail",
                          ),
                        )
                }
                onInput={(event) => event.currentTarget.setCustomValidity("")}
                required={!isName}
                type={isName ? "text" : "email"}
              />
              <FieldDescription>
                {isName ? t("nameHint") : t("emailHint")}
              </FieldDescription>
            </Field>
          </FieldGroup>
        </form>
      </CardContent>
      <DashboardFormFooter
        disabled={formDisabled}
        formId={formId}
        onReset={() => {
          formRef.current?.reset();
          setEdited(false);
        }}
        resetDisabled={!edited}
        status={
          pending
            ? t("updating")
            : preview
              ? edited
                ? t("editedPreview")
                : t("samplePreview")
              : edited
                ? t("edited")
                : t("current")
        }
        submitLabel={
          pending ? t("saving") : isName ? t("saveName") : t("updateEmail")
        }
      />
    </Card>
  );
}
