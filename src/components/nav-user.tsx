"use client";

import { useRouter } from '@tanstack/react-router';
import { useTranslations } from 'use-intl';
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";

import { DashboardAccountMenu } from "@/components/dashboard/dashboard-account-menu";
import type { DashboardUser } from "@/components/dashboard/dashboard-context";
import { reconcileAuthTransition, useSignOutMutation } from "@/hooks/auth";

export function NavUser({ user }: { user: DashboardUser }) {
  const t = useTranslations("NavUser");
  const router = useRouter();
  const queryClient = useQueryClient();
  const signOutMutation = useSignOutMutation();

  const handleSignOut = async () => {
    try {
      const result = await signOutMutation.mutateAsync();

      if (!result.ok) {
        toast.error(t("signOutError"));
        return;
      }

      reconcileAuthTransition(queryClient);
      router.clearCache();
      await router.navigate({ href: result.redirectPath ?? "/signin", replace: true });
      router.clearCache();
    } catch (error) {
      console.error("Sign out failed", error);
      toast.error(t("signOutError"));
    }
  };

  return (
    <DashboardAccountMenu
      billingHref="/dashboard/billing"
      onSignOut={handleSignOut}
      settingsHref="/dashboard/account"
      signOutPending={signOutMutation.isPending}
      statusBadge={t("authenticated")}
      statusLabel={t("sessionActive")}
      user={user}
    />
  );
}
