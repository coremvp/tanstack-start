"use client";

import type { ReactNode } from "react";
import { useTranslations } from 'use-intl';

import { Button } from "@/components/ui/button";
import { CardFooter } from "@/components/ui/card";

export function DashboardFormFooter({
  disabled = false,
  formId,
  onReset,
  resetDisabled,
  status,
  submitLabel,
  submitDisabled = false,
}: {
  disabled?: boolean;
  formId: string;
  onReset?: () => void;
  resetDisabled?: boolean;
  status: ReactNode;
  submitLabel: string;
  submitDisabled?: boolean;
}) {
  const t = useTranslations("DashboardFormFooter");
  return (
    <CardFooter className="flex flex-wrap justify-between gap-3 px-4 sm:px-6">
      <p className="text-xs text-muted-foreground" role="status">
        {status}
      </p>
      <div className="flex items-center gap-2">
        {onReset ? (
          <Button
            disabled={disabled || resetDisabled}
            onClick={onReset}
            size="sm"
            type="button"
            variant="ghost"
          >
            {t("reset")}
          </Button>
        ) : null}
        <Button
          disabled={disabled || submitDisabled}
          form={formId}
          size="sm"
          type="submit"
        >
          {submitLabel}
        </Button>
      </div>
    </CardFooter>
  );
}
