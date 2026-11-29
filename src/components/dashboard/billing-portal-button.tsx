"use client";

import { useTranslations } from "use-intl";

import { useState } from "react";
import { ArrowUpRight } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface BillingPortalButtonProps {
  label?: string;
  target?: string;
  variant?: "default" | "outline";
  className?: string;
}

export function BillingPortalButton({
  label,
  target,
  variant = "outline",
  className,
}: BillingPortalButtonProps) {
  const t = useTranslations("BillingPortalButton");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(false);

  const handleClick = async () => {
    setIsLoading(true);
    setErrorMessage(false);
    try {
      const response = await fetch("/api/billing/portal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });

      const data = (await response.json()) as { url?: string };

      if (!response.ok || !data.url) {
        throw new Error("Unable to open the billing portal.");
      }

      window.location.href = data.url;
    } catch (error) {
      console.error("Portal error:", error);
      setErrorMessage(true);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      <Button
        onClick={handleClick}
        disabled={isLoading}
        variant={variant}
        size="sm"
        className={cn("w-fit", className)}
      >
        {isLoading ? t("opening") : (label ?? t("manage"))}
        {!isLoading && <ArrowUpRight aria-hidden="true" />}
      </Button>
      {errorMessage ? (
        <Alert variant="destructive">
          <AlertTitle>{t("unavailable")}</AlertTitle>
          <AlertDescription>{t("failed")}</AlertDescription>
        </Alert>
      ) : null}
    </div>
  );
}
