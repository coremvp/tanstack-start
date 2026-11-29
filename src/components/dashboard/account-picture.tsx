"use client";

import { useTranslations } from 'use-intl';

import { type FormEvent, useEffect, useRef, useState } from "react";
import {
  useDashboardPicture,
  useDashboardUser,
} from "@/components/dashboard/dashboard-context";
import { DashboardFormFooter } from "@/components/dashboard/dashboard-form-footer";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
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
import { Alert, AlertDescription } from "@/components/ui/alert";
import { validatePictureSelection } from "@/hooks/use-account-picture";
import {
  pictureMessageKey,
  type PictureMessageKey,
} from "@/components/dashboard/account-message";
import { initialsFor } from "@/components/dashboard/dashboard-account-menu";

type Draft =
  | { kind: "upload"; file: File; url: string; ready: boolean }
  | { kind: "remove" };
type Notice = {
  kind: "error" | "success";
  message: PictureMessageKey | "previewOnly" | "removed" | "saved";
};

export function AccountPicture({ preview = false }: { preview?: boolean }) {
  const t = useTranslations("AccountPicture");
  const user = useDashboardUser();
  const picture = useDashboardPicture();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  const selectionId = useRef(0);
  useEffect(
    () => () => {
      selectionId.current += 1;
    },
    [],
  );
  const draftUrl = draft?.kind === "upload" ? draft.url : undefined;
  useEffect(
    () => () => {
      if (draftUrl) URL.revokeObjectURL(draftUrl);
    },
    [draftUrl],
  );

  const reset = () => {
    selectionId.current += 1;
    setDraft(null);
    setNotice(null);
    if (input.current) input.current.value = "";
  };
  const select = async (file: File) => {
    const id = ++selectionId.current;
    setDraft(null);
    setNotice(null);
    try {
      await validatePictureSelection(file);
      if (id !== selectionId.current) return;
      setDraft({
        kind: "upload",
        file,
        url: URL.createObjectURL(file),
        ready: false,
      });
    } catch (error) {
      if (id !== selectionId.current) return;
      setNotice({
        kind: "error",
        message: pictureMessageKey(error),
      });
      if (input.current) input.current.value = "";
    }
  };
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy.current || !draft || (draft.kind === "upload" && !draft.ready))
      return;
    if (preview) {
      reset();
      setNotice({
        kind: "success",
        message: "previewOnly",
      });
      return;
    }
    busy.current = true;
    setNotice(null);
    try {
      await picture.mutation.mutateAsync(
        draft.kind === "upload" ? draft.file : null,
      );
      reset();
      setNotice({
        kind: "success",
        message: draft.kind === "remove" ? "removed" : "saved",
      });
    } catch (error) {
      setNotice({
        kind: "error",
        message: pictureMessageKey(error),
      });
    } finally {
      busy.current = false;
    }
  };
  const onLoadingStatusChange = (status: string) => {
    if (draft?.kind === "remove") return;
    if (draft?.kind !== "upload") {
      picture.onLoadingStatusChange(status);
      return;
    }
    if (status === "loaded") {
      setDraft((current) =>
        current?.kind === "upload" &&
        current.url === draft.url &&
        !current.ready
          ? { ...current, ready: true }
          : current,
      );
    } else if (status === "error") {
      setNotice({
        kind: "error",
        message: "displayFailed",
      });
    }
  };
  const source = draft ? draftUrl : picture.source;
  const pending = picture.mutation.isPending;
  return (
    <Card>
      <CardHeader className="px-4 sm:px-6">
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 px-4 sm:px-6">
        <form
          id="account-picture-form"
          onSubmit={(event) => void save(event)}
          className="flex flex-col gap-4"
        >
          <Avatar className="size-16 rounded-sm">
            <AvatarImage
              key={source ?? "initials"}
              src={source}
              alt={
                draft?.kind === "upload" ? t("selectedAlt") : t("currentAlt")
              }
              onLoadingStatusChange={onLoadingStatusChange}
            />
            <AvatarFallback className="rounded-sm">
              {initialsFor(user.name, user.email)}
            </AvatarFallback>
          </Avatar>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="account-picture">
                {t("uploadLabel")}
              </FieldLabel>
              <div className="flex min-w-0 items-center gap-3">
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => input.current?.click()}
                >
                  {t("chooseFile")}
                </Button>
                <span
                  className="truncate text-sm text-muted-foreground"
                  aria-live="polite"
                >
                  {draft?.kind === "upload"
                    ? draft.file.name
                    : t("noFileChosen")}
                </span>
              </div>
              <Input
                className="hidden"
                id="account-picture"
                type="file"
                accept="image/png,image/jpeg"
                ref={input}
                disabled={pending}
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void select(file);
                }}
              />
              <FieldDescription>{t("uploadHint")}</FieldDescription>
            </Field>
          </FieldGroup>
          <Button
            type="button"
            variant="outline"
            className="self-start"
            disabled={
              pending ||
              draft?.kind === "remove" ||
              (!preview && !picture.data && !picture.isError && !draft)
            }
            onClick={() => {
              selectionId.current += 1;
              setNotice(null);
              if (input.current) input.current.value = "";
              setDraft(
                picture.data || picture.isError || preview
                  ? { kind: "remove" }
                  : null,
              );
            }}
          >
            {t("remove")}
          </Button>
        </form>
        {notice?.kind === "error" ? (
          <Alert variant="destructive">
            <AlertDescription>{t(notice.message)}</AlertDescription>
          </Alert>
        ) : null}
        {picture.isError ? (
          <Alert variant="destructive">
            <AlertDescription>
              {t(pictureMessageKey(picture.error))}{" "}
              <Button
                type="button"
                variant="link"
                disabled={pending}
                onClick={() => void picture.refetch()}
              >
                {t("retry")}
              </Button>
            </AlertDescription>
          </Alert>
        ) : null}
      </CardContent>
      <DashboardFormFooter
        formId="account-picture-form"
        disabled={pending}
        submitDisabled={!draft || (draft.kind === "upload" && !draft.ready)}
        onReset={reset}
        resetDisabled={!draft}
        status={
          pending
            ? t("savingPicture")
            : draft?.kind === "remove"
              ? t("removalDraft")
              : draft
                ? t("uploadDraft")
                : picture.isError
                  ? t("needsAttention")
                  : ((notice ? t(notice.message) : undefined) ??
                    (preview ? t("samplePreview") : t("current")))
        }
        submitLabel={pending ? t("saving") : t("save")}
      />
    </Card>
  );
}
