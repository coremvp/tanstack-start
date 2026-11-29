"use client";

import { useTranslations } from 'use-intl';

import { useRouter } from '@tanstack/react-router';
import { type FormEvent, useRef, useState } from "react";
import { toast } from "sonner";

import { useDashboardUser } from "@/components/dashboard/dashboard-context";
import { AccountProfileForm } from "@/components/dashboard/account-profile-form";
import { AccountPicture } from "@/components/dashboard/account-picture";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  accountErrorKey,
  accountSuccessKey,
  type AccountErrorKey,
} from "@/components/dashboard/account-message";
import type { AuthBaseResult } from "@/services/auth";

type Notice =
  | { kind: "error"; message: AccountErrorKey }
  | { kind: "success"; message: ReturnType<typeof accountSuccessKey> };

class AccountUpdateError extends Error {
  constructor(readonly messageKey: AccountErrorKey) {
    super("Account update failed");
  }
}

async function updateAccount(path: string, payload: object) {
  const response = await fetch(path, {
    body: JSON.stringify(payload),
    headers: { "Content-Type": "application/json" },
    method: "POST",
  });
  const result = (await response.json()) as AuthBaseResult;

  if (!response.ok || !result.ok) {
    throw new AccountUpdateError(accountErrorKey(result));
  }

  return result;
}

export function AccountSettings({ preview = false }: { preview?: boolean }) {
  const t = useTranslations("AccountSettings");
  const user = useDashboardUser();
  const router = useRouter();
  const [notice, setNotice] = useState<Notice | null>(null);
  const [pendingForm, setPendingForm] = useState<"email" | "name" | null>(null);
  const pendingRef = useRef(false);

  const submit = async (
    form: "email" | "name",
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (pendingRef.current) return;
    if (preview) {
      toast(t("previewOnly"));
      return;
    }
    pendingRef.current = true;
    setPendingForm(form);
    setNotice(null);
    const values = new FormData(event.currentTarget);

    try {
      const result = await updateAccount(
        form === "name" ? "/api/auth/name/update" : "/api/auth/email/update",
        form === "name"
          ? { fullName: String(values.get("fullName") ?? "") }
          : { email: String(values.get("email") ?? "") },
      );
      setNotice({
        kind: "success",
        message: accountSuccessKey(result.redirectPath),
      });
      await router.invalidate({ sync: true });
    } catch (error) {
      setNotice({
        kind: "error",
        message:
          error instanceof AccountUpdateError
            ? error.messageKey
            : "updateFailed",
      });
    } finally {
      pendingRef.current = false;
      setPendingForm(null);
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
      {notice ? (
        <Alert variant={notice.kind === "error" ? "destructive" : "default"}>
          <AlertTitle>
            {notice.kind === "error"
              ? t("errorTitle")
              : notice.message === "confirmEmail"
                ? t("confirmationTitle")
                : t("successTitle")}
          </AlertTitle>
          <AlertDescription>{t(notice.message)}</AlertDescription>
        </Alert>
      ) : null}
      <AccountPicture preview={preview} />
      <AccountProfileForm
        disabled={pendingForm !== null}
        field="name"
        key={`account-name-${user.name}`}
        onSubmit={(event) => void submit("name", event)}
        pending={pendingForm === "name"}
        preview={preview}
        value={user.name}
      />
      <AccountProfileForm
        disabled={pendingForm !== null}
        field="email"
        key={`account-email-${user.email}`}
        onSubmit={(event) => void submit("email", event)}
        pending={pendingForm === "email"}
        preview={preview}
        value={user.email}
      />
    </DemoDashboardPage>
  );
}
