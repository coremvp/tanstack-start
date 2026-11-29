import { useLocale, useTranslations } from 'use-intl';
import type { ReactNode } from "react";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
  DemoDashboardSplit,
} from "@/components/dashboard/demo-dashboard-page";

export type OrganizationMemberModel = {
  action?: ReactNode;
  email?: string;
  id: string;
  initials: string;
  name: string;
  role: string;
  roleControl?: ReactNode;
};

export type OrganizationInvitationModel = {
  action?: ReactNode;
  email: string;
  expires: string;
  id: string;
  role: string;
};

export function OrganizationPageContent({
  actions,
  description,
  eyebrow,
  invitations,
  invitationsEmptyMessage,
  inviteContent,
  inviteDescription,
  loading = false,
  members,
  membersDescription,
  message,
  overviewRows,
  role,
  title,
}: {
  actions?: ReactNode;
  description: string;
  eyebrow?: ReactNode;
  invitations: readonly OrganizationInvitationModel[];
  invitationsEmptyMessage?: string;
  inviteContent: ReactNode;
  inviteDescription: string;
  loading?: boolean;
  members: readonly OrganizationMemberModel[];
  membersDescription: string;
  message?: ReactNode;
  overviewRows: readonly { label: string; value: ReactNode }[];
  role: string;
  title: string;
}) {
  const t = useTranslations("OrganizationPage");
  const locale = useLocale();
  const roleLabels: Record<string, string> = {
    owner: t("owner"),
    admin: t("admin"),
    member: t("member"),
    Loading: t("loading"),
  };
  const roleLabel = roleLabels[role] ?? role;
  return (
    <DemoDashboardPage
      header={
        <DemoDashboardPageHeader
          actions={actions}
          description={description}
          eyebrow={eyebrow}
          title={title}
          titleAccessory={
            <Badge className="capitalize" variant="secondary">
              {roleLabel}
            </Badge>
          }
        />
      }
    >
      {message}

      <DemoDashboardSplit
        main={
          <>
            <Card
              className="[--dashboard-card-content-padding:0rem]"
              data-dashboard-section="organization-members"
            >
              <CardHeader>
                <CardTitle>{t("members")}</CardTitle>
                <CardDescription>{membersDescription}</CardDescription>
              </CardHeader>
              <CardContent className="px-4 sm:px-6">
                {loading && members.length === 0 ? (
                  <div
                    aria-label={t("loadingMembers")}
                    className="flex flex-col gap-3 py-4"
                  >
                    <Skeleton className="h-10 w-full" />
                    <Skeleton className="h-10 w-full" />
                  </div>
                ) : members.length === 0 ? (
                  <Empty className="py-6">
                    <EmptyHeader>
                      <EmptyTitle>{t("noMembers")}</EmptyTitle>
                      <EmptyDescription>
                        {t("membersDescription")}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table aria-label={t("membersTable")} className="table-fixed">
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("member")}</TableHead>
                        <TableHead className="w-20 text-right">
                          {t("action")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {members.map((member) => (
                        <TableRow key={member.id}>
                          <TableCell className="py-3 whitespace-normal">
                            <div className="flex items-center gap-3">
                              <Avatar className="hidden size-8 shrink-0 sm:flex">
                                <AvatarFallback>
                                  {member.initials}
                                </AvatarFallback>
                              </Avatar>
                              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                                <div className="flex min-w-0 flex-1 flex-col gap-1">
                                  <p className="break-words font-medium">
                                    {member.name}
                                  </p>
                                  {member.email ? (
                                    <p className="break-all text-xs text-muted-foreground">
                                      {member.email}
                                    </p>
                                  ) : null}
                                </div>
                                <div className="shrink-0">
                                  {member.roleControl ?? (
                                    <Badge
                                      className="capitalize"
                                      variant="outline"
                                    >
                                      {roleLabels[member.role] ?? member.role}
                                    </Badge>
                                  )}
                                </div>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell className="text-right">
                            {member.action}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
              <CardFooter className="mt-3 gap-2 px-4 text-xs text-muted-foreground sm:px-6">
                {loading
                  ? t("loadingMembership")
                  : t("memberCount", {
                      count: members.length,
                      role: roleLabel,
                    })}
              </CardFooter>
            </Card>

            <Card
              className="[--dashboard-card-content-padding:0rem]"
              data-dashboard-section="organization-invitations"
            >
              <CardHeader>
                <CardTitle>{t("pending")}</CardTitle>
                <CardDescription>{t("pendingDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="px-4 sm:px-6">
                {loading && invitations.length === 0 ? (
                  <Skeleton
                    aria-label={t("loadingInvitations")}
                    className="my-4 h-10 w-full"
                  />
                ) : invitations.length === 0 ? (
                  <Empty className="py-6">
                    <EmptyHeader>
                      <EmptyTitle>{t("invitations")}</EmptyTitle>
                      <EmptyDescription>
                        {invitationsEmptyMessage ?? t("noInvitations")}
                      </EmptyDescription>
                    </EmptyHeader>
                  </Empty>
                ) : (
                  <Table
                    aria-label={t("invitationsTable")}
                    className="table-fixed"
                  >
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("email")}</TableHead>
                        <TableHead className="hidden w-32 sm:table-cell">
                          {t("role")}
                        </TableHead>
                        <TableHead className="w-20 text-right">
                          {t("action")}
                        </TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {invitations.map((invitation) => (
                        <TableRow key={invitation.id}>
                          <TableCell className="py-3 whitespace-normal">
                            <p className="break-all font-medium">
                              {invitation.email}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {t("expires", { date: invitation.expires })}
                            </p>
                            <Badge
                              className="mt-2 capitalize sm:hidden"
                              variant="outline"
                            >
                              {roleLabels[invitation.role] ?? invitation.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="hidden sm:table-cell">
                            <Badge className="capitalize" variant="outline">
                              {roleLabels[invitation.role] ?? invitation.role}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {invitation.action}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
              <CardFooter className="mt-3 px-4 text-xs text-muted-foreground sm:px-6">
                {loading ? t("loadingInvitationDetails") : t("expiration")}
              </CardFooter>
            </Card>
          </>
        }
        aside={
          <>
            <Card data-dashboard-section="organization-overview">
              <CardHeader>
                <CardTitle>{t("overview")}</CardTitle>
                <CardDescription>{t("overviewDescription")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col divide-y">
                {overviewRows.map((row) => (
                  <div
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    key={row.label}
                  >
                    <span className="text-sm text-muted-foreground">
                      {row.label}
                    </span>
                    <span className="min-w-0 break-words text-right text-sm font-medium capitalize">
                      {typeof row.value === "number"
                        ? new Intl.NumberFormat(locale).format(row.value)
                        : row.value}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card data-dashboard-section="organization-invite-form">
              <CardHeader>
                <CardTitle>{t("invite")}</CardTitle>
                <CardDescription>{inviteDescription}</CardDescription>
              </CardHeader>
              <CardContent>{inviteContent}</CardContent>
            </Card>
          </>
        }
      />
    </DemoDashboardPage>
  );
}
