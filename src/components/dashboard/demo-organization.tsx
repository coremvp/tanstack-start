"use client";

import { useLocale, useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import { toast } from "sonner";

import { useDemoOrganization } from "@/components/dashboard/demo-organization-context";
import { OrganizationPageContent } from "@/components/dashboard/organization-page-content";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { publicLinks } from "@/config/public-links";
import { canPerformOrganizationAction } from "@/services/organizations/permissions";

export function DemoOrganization() {
  const t = useTranslations("DemoOrganization");
  const locale = useLocale();
  const expirationDates: Record<string, string> = {
    "Sep 6, 2026": "2026-09-06",
    "Sep 8, 2026": "2026-09-08",
    "Sep 9, 2026": "2026-09-09",
  };
  const formatExpiration = (value: string) =>
    expirationDates[value]
      ? new Intl.DateTimeFormat(locale, {
          dateStyle: "medium",
          timeZone: "UTC",
        }).format(new Date(`${expirationDates[value]}T00:00:00Z`))
      : value;
  const roleLabels: Record<string, string> = {
    owner: t("owner"),
    admin: t("admin"),
    member: t("member"),
  };
  const { organization, persona } = useDemoOrganization();
  const role =
    organization.members.find((member) => member.email === persona.email)
      ?.role ?? "member";
  const canManageMembers = canPerformOrganizationAction(role, "manage_members");
  const canReadInvitations = canPerformOrganizationAction(
    role,
    "read_invitations",
  );

  const inviteContent = canManageMembers ? (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        toast(t("invitePreview"));
      }}
    >
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="demo-invitation-email">{t("email")}</FieldLabel>
          <Input
            id="demo-invitation-email"
            onInvalid={(event) =>
              event.currentTarget.setCustomValidity(
                t(
                  event.currentTarget.validity.valueMissing
                    ? "emailRequired"
                    : "emailInvalid",
                ),
              )
            }
            onInput={(event) => event.currentTarget.setCustomValidity("")}
            placeholder="teammate@example.com"
            required
            type="email"
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="demo-invitation-role">{t("role")}</FieldLabel>
          <Select defaultValue="member">
            <SelectTrigger id="demo-invitation-role" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {canPerformOrganizationAction(role, "invite_admin") ? (
                  <SelectItem value="admin">{t("admin")}</SelectItem>
                ) : null}
                <SelectItem value="member">{t("member")}</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Button type="submit">{t("createInvite")}</Button>
      </FieldGroup>
    </form>
  ) : (
    <p className="text-sm text-muted-foreground">{t("restricted")}</p>
  );

  return (
    <OrganizationPageContent
      actions={
        <Button asChild variant="outline">
          <Link to={publicLinks.coremvpOrganizationsDocs}>{t("setup")}</Link>
        </Button>
      }
      description={t("description")}
      invitations={(canReadInvitations ? organization.invitations : []).map(
        (invitation) => ({
          action: canPerformOrganizationAction(
            role,
            invitation.role === "admin"
              ? "revoke_admin_invitation"
              : "revoke_member_invitation",
          ) ? (
            <Button
              onClick={() => toast(t("revokePreview"))}
              size="sm"
              variant="ghost"
            >
              {t("revoke")}
            </Button>
          ) : undefined,
          email: invitation.email,
          expires: formatExpiration(invitation.expires),
          id: invitation.email,
          role: invitation.role,
        }),
      )}
      invitationsEmptyMessage={
        canReadInvitations ? t("noInvitations") : t("invitationsRestricted")
      }
      inviteContent={inviteContent}
      inviteDescription={
        canManageMembers
          ? t("invitationDescription")
          : t("managementRestricted")
      }
      members={organization.members.map((member) => {
        const canChangeRole =
          member.role !== "owner" &&
          canPerformOrganizationAction(role, "change_membership_role");
        const canRemove = canPerformOrganizationAction(
          role,
          member.role === "admin" ? "remove_admin" : "remove_member",
        );

        return {
          action:
            member.role !== "owner" && canRemove ? (
              <Button
                onClick={() => toast(t("removePreview"))}
                size="sm"
                variant="ghost"
              >
                {t("remove")}
              </Button>
            ) : undefined,
          email: member.email,
          id: member.email,
          initials: member.initials,
          name: member.name,
          role: member.role,
          roleControl: canChangeRole ? (
            <Select
              onValueChange={() => toast(t("rolePreview"))}
              value={member.role}
            >
              <SelectTrigger
                aria-label={t("roleFor", { member: member.email })}
                className="w-28 capitalize"
                size="sm"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  <SelectItem value="admin">{t("admin")}</SelectItem>
                  <SelectItem value="member">{t("member")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          ) : undefined,
        };
      })}
      membersDescription={t("membersDescription")}
      overviewRows={[
        { label: t("members"), value: organization.members.length },
        {
          label: t("pending"),
          value: canReadInvitations
            ? organization.invitations.length
            : t("notAvailable"),
        },
        { label: t("yourRole"), value: roleLabels[role] },
      ]}
      role={role}
      title={organization.name}
    />
  );
}
