"use client";

import { useLocale, useTranslations } from 'use-intl';

import { Link } from '@tanstack/react-router';
import {
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import { OrganizationPageContent } from "@/components/dashboard/organization-page-content";
import {
  DemoDashboardPage,
  DemoDashboardPageHeader,
} from "@/components/dashboard/demo-dashboard-page";
import { useOrganizationSelection } from "@/components/dashboard/organization-selection";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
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

import { useOrganizationErrorMessage } from "./messages";

import {
  organizationRequest,
  type Organization,
  type OrganizationInvitation,
  type OrganizationMember,
} from "./api";

type InvitationResult = {
  invitation: OrganizationInvitation;
  sharePath: string;
};

const initialsFor = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("") || "?";

export function OrganizationDetail({
  organizationId,
}: {
  organizationId: string;
}) {
  const t = useTranslations("OrganizationDetail");
  const locale = useLocale();
  const errorMessage = useOrganizationErrorMessage();
  const roleLabels: Record<string, string> = {
    owner: t("owner"),
    admin: t("admin"),
    member: t("member"),
  };
  const { organization: selectedOrganization, selectOrganization } =
    useOrganizationSelection();
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<OrganizationMember[]>([]);
  const [invitations, setInvitations] = useState<OrganizationInvitation[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "member">("member");
  const [message, setMessage] = useState<{
    key:
      | "loadingOrganization"
      | "loadFailed"
      | "inviteFailed"
      | "memberFailed"
      | "revokeFailed";
    error?: unknown;
  } | null>({ key: "loadingOrganization" });
  const [sharePath, setSharePath] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const busyRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const nextOrganization = await organizationRequest<Organization>(
        `/api/organizations/${organizationId}`,
      );
      const nextMembers = await organizationRequest<OrganizationMember[]>(
        `/api/organizations/${organizationId}/members`,
      );
      let nextInvitations: OrganizationInvitation[] = [];
      if (nextOrganization.role !== "member") {
        nextInvitations = await organizationRequest<OrganizationInvitation[]>(
          `/api/organizations/${organizationId}/invitations`,
        );
      }
      setOrganization(nextOrganization);
      setMembers(nextMembers);
      setInvitations(nextInvitations);
      setMessage(null);
    } catch (error) {
      setMessage({ key: "loadFailed", error });
    } finally {
      setLoading(false);
    }
  }, [organizationId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (organization && selectedOrganization?.id !== organization.id)
      selectOrganization(organization.id);
  }, [organization, selectedOrganization, selectOrganization]);

  const invite = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busyRef.current) return;
    busyRef.current = true;
    setSubmitting(true);
    setMessage(null);
    setSharePath("");
    try {
      const result = await organizationRequest<InvitationResult>(
        `/api/organizations/${organizationId}/invitations`,
        { body: JSON.stringify({ email, role }), method: "POST" },
      );
      setEmail("");
      setSharePath(result.sharePath);
      await load();
    } catch (error) {
      setMessage({ key: "inviteFailed", error });
    } finally {
      busyRef.current = false;
      setSubmitting(false);
    }
  };

  const mutateMember = async (
    userId: string,
    method: "DELETE" | "PATCH",
    nextRole?: "admin" | "member",
  ) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPendingAction(userId);
    setMessage(null);
    try {
      await organizationRequest(
        `/api/organizations/${organizationId}/members/${userId}`,
        {
          body: nextRole ? JSON.stringify({ role: nextRole }) : undefined,
          method,
        },
      );
      await load();
    } catch (error) {
      setMessage({ key: "memberFailed", error });
    } finally {
      busyRef.current = false;
      setPendingAction(null);
    }
  };

  const revokeInvitation = async (invitationId: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setPendingAction(invitationId);
    setMessage(null);
    try {
      await organizationRequest(
        `/api/organizations/${organizationId}/invitations/${invitationId}`,
        { method: "DELETE" },
      );
      await load();
    } catch (error) {
      setMessage({ key: "revokeFailed", error });
    } finally {
      busyRef.current = false;
      setPendingAction(null);
    }
  };

  const displayMessage = message
    ? errorMessage(message.error, t(message.key))
    : "";
  const canManageMembers =
    organization?.kind === "team" &&
    (organization?.role === "owner" || organization?.role === "admin");

  if (!loading && !organization) {
    return (
      <DemoDashboardPage
        layout="focused"
        header={
          <DemoDashboardPageHeader
            title={t("organization")}
            description={t("unavailable")}
            eyebrow={
              <Link
                to="/dashboard/organizations"
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {t("back")}
              </Link>
            }
          />
        }
      >
        <Card>
          <CardContent>
            <Alert variant="destructive">
              <AlertTitle>{t("unable")}</AlertTitle>
              <AlertDescription>{displayMessage}</AlertDescription>
            </Alert>
          </CardContent>
          <CardFooter className="justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {t("countsUnavailable")}
            </p>
            <Button variant="outline" size="sm" onClick={() => void load()}>
              {t("retry")}
            </Button>
          </CardFooter>
        </Card>
      </DemoDashboardPage>
    );
  }

  const inviteContent = canManageMembers ? (
    <div className="flex flex-col gap-4">
      <form onSubmit={invite}>
        <FieldGroup className="gap-4">
          <Field>
            <FieldLabel htmlFor="invitation-email">{t("email")}</FieldLabel>
            <Input
              id="invitation-email"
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
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="invitation-role">{t("role")}</FieldLabel>
            <Select
              onValueChange={(value) => setRole(value as "admin" | "member")}
              value={role}
            >
              <SelectTrigger id="invitation-role" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {organization?.role === "owner" ? (
                    <SelectItem value="admin">{t("admin")}</SelectItem>
                  ) : null}
                  <SelectItem value="member">{t("member")}</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
          <Button disabled={submitting || pendingAction !== null} type="submit">
            {submitting ? t("creating") : t("createInvite")}
          </Button>
        </FieldGroup>
      </form>

      {sharePath ? (
        <div className="flex flex-col gap-3 rounded-md border p-3">
          <p className="text-sm font-medium">{t("copyNow")}</p>
          <p className="break-all font-mono text-xs text-muted-foreground">
            {sharePath}
          </p>
          <Button
            onClick={() =>
              void navigator.clipboard.writeText(
                `${window.location.origin}${sharePath}`,
              )
            }
            size="sm"
            type="button"
            variant="secondary"
          >
            {t("copy")}
          </Button>
        </div>
      ) : null}
    </div>
  ) : (
    <p className="text-sm text-muted-foreground">
      {organization?.kind === "personal"
        ? t("personalDescription")
        : t("restricted")}
    </p>
  );

  return (
    <OrganizationPageContent
      description={t("description")}
      eyebrow={
        <Link
          className="text-sm text-muted-foreground hover:text-foreground"
          to="/dashboard/organizations"
        >
          {t("back")}
        </Link>
      }
      invitations={invitations.map((invitation) => ({
        action:
          organization?.role === "owner" || invitation.role === "member" ? (
            <Button
              disabled={submitting || pendingAction !== null}
              onClick={() => void revokeInvitation(invitation.id)}
              size="sm"
              type="button"
              variant="ghost"
            >
              {pendingAction === invitation.id ? t("revoking") : t("revoke")}
            </Button>
          ) : undefined,
        email: invitation.email,
        expires: new Date(invitation.expiresAt).toLocaleDateString(locale),
        id: invitation.id,
        role: invitation.role,
      }))}
      invitationsEmptyMessage={
        canManageMembers ? t("noInvitations") : t("invitationRestricted")
      }
      inviteContent={inviteContent}
      loading={loading}
      inviteDescription={
        canManageMembers ? t("expiration") : t("managementRestricted")
      }
      members={members.map((member) => {
        const memberName = member.fullName || member.email || t("unnamed");
        const canChangeRole =
          organization?.role === "owner" && member.role !== "owner";
        const canRemove =
          canManageMembers &&
          member.role !== "owner" &&
          !(organization?.role === "admin" && member.role === "admin");

        return {
          action: canRemove ? (
            <Button
              disabled={submitting || pendingAction !== null}
              onClick={() => void mutateMember(member.userId, "DELETE")}
              size="sm"
              type="button"
              variant="ghost"
            >
              {pendingAction === member.userId ? t("updating") : t("remove")}
            </Button>
          ) : undefined,
          email: member.fullName ? (member.email ?? undefined) : undefined,
          id: member.userId,
          initials: initialsFor(memberName),
          name: memberName,
          role: member.role,
          roleControl: canChangeRole ? (
            <Select
              disabled={submitting || pendingAction !== null}
              onValueChange={(value) =>
                void mutateMember(
                  member.userId,
                  "PATCH",
                  value as "admin" | "member",
                )
              }
              value={member.role}
            >
              <SelectTrigger
                aria-label={t("roleFor", {
                  member: member.email ?? member.userId,
                })}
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
          ) : (
            <Badge className="capitalize" variant="outline">
              {roleLabels[member.role]}
            </Badge>
          ),
        };
      })}
      membersDescription={t("membersDescription")}
      message={
        message ? (
          <p aria-live="polite" className="text-sm text-muted-foreground">
            {displayMessage}
          </p>
        ) : undefined
      }
      overviewRows={[
        { label: t("members"), value: loading ? t("loading") : members.length },
        {
          label: t("pendingInvitations"),
          value: loading
            ? t("loading")
            : canManageMembers
              ? invitations.length
              : t("notAvailable"),
        },
        {
          label: t("yourRole"),
          value: organization
            ? roleLabels[organization.role ?? "member"]
            : t("loadingRole"),
        },
      ]}
      role={organization?.role ?? t("loadingRole")}
      title={organization?.name ?? t("organization")}
    />
  );
}
