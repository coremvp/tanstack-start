"use client";

import { useTranslations } from 'use-intl';

import type { FormEvent } from "react";
import { useId } from "react";
import { toast } from "sonner";

import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Questionnaire,
  QuestionnaireActions,
  QuestionnaireChoice,
  QuestionnaireChoiceDescription,
  QuestionnaireChoices,
  QuestionnaireDescription,
  QuestionnaireError,
  QuestionnaireInput,
  QuestionnaireItem,
  QuestionnaireNext,
  QuestionnairePrevious,
  QuestionnaireProgress,
  QuestionnaireSkip,
  QuestionnaireSubmit,
  QuestionnaireTitle,
} from "@/components/ui/questionnaire";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";

const questions = [
  {
    name: "goal",
    required: true,
    choices: [{ value: "launch" }, { value: "grow" }, { value: "automate" }],
  },
  {
    name: "channels",
    choices: [
      { value: "product" },
      { value: "email" },
      { value: "community" },
      { value: "partners" },
    ],
  },
  {
    name: "timing",
    required: true,
    choices: [{ value: "week" }, { value: "month" }, { value: "quarter" }],
  },
] as const;

export function DemoOnboarding({
  showSampleBadge = false,
}: {
  showSampleBadge?: boolean;
}) {
  const t = useTranslations("DemoOnboarding");
  const goalTitleId = useId();
  const channelsTitleId = useId();
  const timingTitleId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    toast(t("previewOnly"), {
      description: t("previewDescription"),
    });
  }

  return (
    <DemoDashboardPage
      layout="focused"
      header={
        <DemoDashboardPageHeader
          description={t("description")}
          eyebrow={showSampleBadge ? t("sampleData") : undefined}
          title={t("title")}
        />
      }
    >
      <Questionnaire
        className="w-full"
        items={questions}
        defaultItem="goal"
        shortcuts="letters"
        onSubmit={handleSubmit}
      >
        <Card>
          <QuestionnaireItem aria-labelledby={goalTitleId} name="goal" required>
            <CardHeader className="flex flex-col gap-2 sm:grid">
              <QuestionnaireTitle id={goalTitleId} render={<CardTitle />}>
                {t("goalQuestion")}
              </QuestionnaireTitle>
              <QuestionnaireDescription render={<CardDescription />}>
                {t("goalDescription")}
              </QuestionnaireDescription>
              <CardAction className="order-first sm:order-none">
                <QuestionnaireProgress
                  render={(props, { current, total }) => (
                    <div
                      {...props}
                      aria-label={t("progressLabel")}
                      aria-valuetext={t("progress", { current, total })}
                    >
                      {t("progress", { current, total })}
                    </div>
                  )}
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              <QuestionnaireChoices>
                <QuestionnaireChoice value="launch">
                  {t("launch")}
                  <QuestionnaireChoiceDescription>
                    {t("launchDescription")}
                  </QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
                <QuestionnaireChoice value="grow">
                  {t("grow")}
                  <QuestionnaireChoiceDescription>
                    {t("growDescription")}
                  </QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
                <QuestionnaireChoice value="automate">
                  {t("automate")}
                  <QuestionnaireChoiceDescription>
                    {t("automateDescription")}
                  </QuestionnaireChoiceDescription>
                </QuestionnaireChoice>
                <QuestionnaireInput
                  aria-label={t("otherGoalLabel")}
                  placeholder={t("otherGoalPlaceholder")}
                />
              </QuestionnaireChoices>
              <QuestionnaireError>{t("requiredError")}</QuestionnaireError>
            </CardContent>
          </QuestionnaireItem>

          <QuestionnaireItem
            aria-labelledby={channelsTitleId}
            name="channels"
            multiple
          >
            <CardHeader className="flex flex-col gap-2 sm:grid">
              <QuestionnaireTitle id={channelsTitleId} render={<CardTitle />}>
                {t("channelsQuestion")}
              </QuestionnaireTitle>
              <QuestionnaireDescription render={<CardDescription />}>
                {t("channelsDescription")}
              </QuestionnaireDescription>
              <CardAction className="order-first sm:order-none">
                <QuestionnaireProgress
                  render={(props, { current, total }) => (
                    <div
                      {...props}
                      aria-label={t("progressLabel")}
                      aria-valuetext={t("progress", { current, total })}
                    >
                      {t("progress", { current, total })}
                    </div>
                  )}
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              <QuestionnaireChoices>
                <QuestionnaireChoice value="product">
                  {t("product")}
                </QuestionnaireChoice>
                <QuestionnaireChoice value="email">
                  {t("email")}
                </QuestionnaireChoice>
                <QuestionnaireChoice value="community">
                  {t("community")}
                </QuestionnaireChoice>
                <QuestionnaireChoice value="partners">
                  {t("partners")}
                </QuestionnaireChoice>
              </QuestionnaireChoices>
              <QuestionnaireError>{t("optionalError")}</QuestionnaireError>
            </CardContent>
          </QuestionnaireItem>

          <QuestionnaireItem
            aria-labelledby={timingTitleId}
            name="timing"
            required
          >
            <CardHeader className="flex flex-col gap-2 sm:grid">
              <QuestionnaireTitle id={timingTitleId} render={<CardTitle />}>
                {t("timingQuestion")}
              </QuestionnaireTitle>
              <QuestionnaireDescription render={<CardDescription />}>
                {t("timingDescription")}
              </QuestionnaireDescription>
              <CardAction className="order-first sm:order-none">
                <QuestionnaireProgress
                  render={(props, { current, total }) => (
                    <div
                      {...props}
                      aria-label={t("progressLabel")}
                      aria-valuetext={t("progress", { current, total })}
                    >
                      {t("progress", { current, total })}
                    </div>
                  )}
                />
              </CardAction>
            </CardHeader>
            <CardContent>
              <QuestionnaireChoices>
                <QuestionnaireChoice value="week">
                  {t("week")}
                </QuestionnaireChoice>
                <QuestionnaireChoice value="month">
                  {t("month")}
                </QuestionnaireChoice>
                <QuestionnaireChoice value="quarter">
                  {t("quarter")}
                </QuestionnaireChoice>
              </QuestionnaireChoices>
              <QuestionnaireError>{t("requiredError")}</QuestionnaireError>
            </CardContent>
          </QuestionnaireItem>

          <CardFooter>
            <QuestionnaireActions className="w-full">
              <QuestionnairePrevious>{t("previous")}</QuestionnairePrevious>
              <QuestionnaireSkip>{t("skip")}</QuestionnaireSkip>
              <QuestionnaireNext>{t("next")}</QuestionnaireNext>
              <QuestionnaireSubmit>{t("savePlan")}</QuestionnaireSubmit>
            </QuestionnaireActions>
          </CardFooter>
        </Card>
      </Questionnaire>
    </DemoDashboardPage>
  );
}
