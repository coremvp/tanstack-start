import { useTranslations } from 'use-intl';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function OrganizationAvailabilityCard({
  state,
}: {
  state: "missing" | "misconfigured";
}) {
  const t = useTranslations("OrganizationAvailability");
  return (
    <Card
      data-dashboard-section={
        state === "missing" ? "organizations-missing" : undefined
      }
      role={state === "misconfigured" ? "alert" : undefined}
    >
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <p className="text-sm text-muted-foreground">
          {state === "missing" ? t("missing") : t("misconfigured")}
        </p>
      </CardContent>
      <CardFooter>
        <p className="text-xs text-muted-foreground">{t("footer")}</p>
      </CardFooter>
    </Card>
  );
}
