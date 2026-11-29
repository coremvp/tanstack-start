"use client";

import { useTranslations } from 'use-intl';

import { type FormEvent, useState } from "react";
import { toast } from "sonner";

import {
  demoProductSettings,
  demoWeeklyDigest,
} from "@/components/dashboard/demo-settings-data";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import {
  ProductSettingsForm,
  RevenueNotificationForm,
} from "@/components/dashboard/product-settings-form";
import { Badge } from "@/components/ui/badge";

export function DemoSettings({
  showSampleBadge = false,
}: {
  showSampleBadge?: boolean;
}) {
  const t = useTranslations("DemoSettings");
  const [settings, setSettings] = useState(demoProductSettings);
  const [weeklyDigest, setWeeklyDigest] = useState(demoWeeklyDigest);
  const dirty = Object.keys(demoProductSettings).some(
    (key) =>
      settings[key as keyof typeof settings] !==
      demoProductSettings[key as keyof typeof settings],
  );

  function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    toast(t("previewOnly"));
  }

  return (
    <DemoDashboardPage
      layout="focused"
      header={
        <DemoDashboardPageHeader
          title={t("title")}
          description={null}
          eyebrow={
            showSampleBadge ? (
              <Badge variant="secondary">{t("sampleData")}</Badge>
            ) : undefined
          }
        />
      }
    >
      <ProductSettingsForm
        dirty={dirty}
        onChange={(change) =>
          setSettings((current) => ({ ...current, ...change }))
        }
        onReset={() => setSettings(demoProductSettings)}
        onSubmit={saveSettings}
        settings={settings}
      />
      <RevenueNotificationForm
        dirty={weeklyDigest !== demoWeeklyDigest}
        onChange={setWeeklyDigest}
        onReset={() => setWeeklyDigest(demoWeeklyDigest)}
        onSubmit={saveSettings}
        weeklyDigest={weeklyDigest}
      />
    </DemoDashboardPage>
  );
}
