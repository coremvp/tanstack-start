import '@tanstack/react-start/server-only';

import { createHash, randomBytes } from "node:crypto";

import type { OrganizationMembershipRole } from "@/lib/db/models/organizations";
import { OrganizationRepository } from "@/lib/db/repositories/organization.repository";
import { createLogger } from "@/lib/logger";

import {
  InvalidOrganizationInvitationError,
  OrganizationConflictError,
  OrganizationNotFoundError,
  OrganizationUnauthenticatedError,
} from "./errors";
import { requireOrganizationRole } from "./policy";
import type { OrganizationActor } from "./types";

const logger = createLogger("OrganizationService");
const invitationLifetimeMs = 7 * 24 * 60 * 60 * 1000;

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashInvitationToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const requirePermanentConfirmedEmail = (actor: OrganizationActor) => {
  if (
    actor.isAnonymous ||
    !actor.email ||
    !actor.emailConfirmedAt ||
    normalizeEmail(actor.email).length === 0
  ) {
    throw new OrganizationUnauthenticatedError();
  }

  return normalizeEmail(actor.email);
};

export const listOrganizations = async (actor: OrganizationActor) => {
  if (actor.isAnonymous) throw new OrganizationUnauthenticatedError();
  await OrganizationRepository.ensurePersonal(actor.id);
  return OrganizationRepository.listForUser(actor.id);
};

export const createOrganization = async (
  actor: OrganizationActor,
  name: string,
) => {
  const organization = await OrganizationRepository.create({
    name: name.trim(),
    ownerUserId: actor.id,
  });

  logger.info("Organization security event", {
    action: "organization_created",
    actorUserId: actor.id,
    organizationId: organization.id,
    outcome: "succeeded",
  });

  return organization;
};

export const getOrganization = async (
  actor: OrganizationActor,
  organizationId: string,
) => {
  const role = await requireOrganizationRole({
    action: "read_organization",
    organizationId,
    userId: actor.id,
  });
  const organization = await OrganizationRepository.findForUser(
    actor.id,
    organizationId,
  );

  if (!organization) {
    throw new OrganizationNotFoundError();
  }

  return { ...organization, role };
};

export const listOrganizationMembers = async (
  actor: OrganizationActor,
  organizationId: string,
) => {
  await requireOrganizationRole({
    action: "read_members",
    organizationId,
    userId: actor.id,
  });
  const members = await OrganizationRepository.listMemberships(organizationId);

  if (!members) {
    throw new OrganizationNotFoundError();
  }

  return members;
};

export const changeOrganizationMembershipRole = async ({
  actor,
  organizationId,
  role,
  userId,
}: {
  actor: OrganizationActor;
  organizationId: string;
  role: OrganizationMembershipRole;
  userId: string;
}) => {
  await requireOrganizationRole({
    action: "change_membership_role",
    organizationId,
    userId: actor.id,
  });
  const targetRole = await OrganizationRepository.findRole(
    userId,
    organizationId,
  );

  if (targetRole === "owner") {
    throw new OrganizationConflictError(
      "The organization owner role is canonical.",
    );
  }

  if (!targetRole) {
    throw new OrganizationNotFoundError();
  }

  const membership = await OrganizationRepository.updateMembershipRole(
    organizationId,
    userId,
    role,
  );

  if (!membership) {
    throw new OrganizationNotFoundError();
  }

  logger.info("Organization security event", {
    action: "membership_role_changed",
    actorUserId: actor.id,
    organizationId,
    outcome: "succeeded",
    role,
    targetUserId: userId,
  });

  return membership;
};

export const removeOrganizationMember = async ({
  actor,
  organizationId,
  userId,
}: {
  actor: OrganizationActor;
  organizationId: string;
  userId: string;
}) => {
  await requireOrganizationRole({
    action: "manage_members",
    organizationId,
    userId: actor.id,
  });
  const targetRole = await OrganizationRepository.findRole(
    userId,
    organizationId,
  );

  if (targetRole === "owner") {
    throw new OrganizationConflictError(
      "The organization owner cannot be removed.",
    );
  }

  if (!targetRole) {
    throw new OrganizationNotFoundError();
  }

  await requireOrganizationRole({
    action: targetRole === "admin" ? "remove_admin" : "remove_member",
    organizationId,
    userId: actor.id,
  });
  const membership = await OrganizationRepository.removeMembership(
    organizationId,
    userId,
  );

  if (!membership) {
    throw new OrganizationNotFoundError();
  }

  logger.info("Organization security event", {
    action: "membership_removed",
    actorUserId: actor.id,
    organizationId,
    outcome: "succeeded",
    targetUserId: userId,
  });

  return membership;
};

export const listOrganizationInvitations = async (
  actor: OrganizationActor,
  organizationId: string,
) => {
  await requireOrganizationRole({
    action: "read_invitations",
    organizationId,
    userId: actor.id,
  });
  const invitations =
    await OrganizationRepository.listInvitations(organizationId);

  return invitations.map((invitation) => ({
    createdAt: invitation.createdAt,
    email: invitation.email,
    expiresAt: invitation.expiresAt,
    id: invitation.id,
    invitedBy: invitation.invitedBy,
    organizationId: invitation.organizationId,
    role: invitation.role,
  }));
};

export const createOrganizationInvitation = async ({
  actor,
  email,
  organizationId,
  role,
}: {
  actor: OrganizationActor;
  email: string;
  organizationId: string;
  role: OrganizationMembershipRole;
}) => {
  await requireOrganizationRole({
    action: role === "admin" ? "invite_admin" : "invite_member",
    organizationId,
    userId: actor.id,
  });
  const organization = await OrganizationRepository.findForUser(
    actor.id,
    organizationId,
  );
  if (!organization || organization.kind === "personal") {
    throw new OrganizationConflictError(
      "Personal Organizations cannot have invited members.",
    );
  }

  const rawToken = randomBytes(32).toString("base64url");
  const result = await OrganizationRepository.createInvitation({
    email: normalizeEmail(email),
    expiresAt: new Date(Date.now() + invitationLifetimeMs),
    invitedBy: actor.id,
    organizationId,
    role,
    tokenHash: hashInvitationToken(rawToken),
  });

  if (result.state === "organization_not_found") {
    throw new OrganizationNotFoundError();
  }

  if (result.state === "already_member") {
    throw new OrganizationConflictError(
      "The invitee already belongs to this organization.",
    );
  }

  if (result.state === "pending_exists") {
    throw new OrganizationConflictError("A current invitation already exists.");
  }

  logger.info("Organization security event", {
    action: "invitation_created",
    actorUserId: actor.id,
    invitationId: result.invitation.id,
    organizationId,
    outcome: "succeeded",
    role,
  });

  return {
    invitation: {
      createdAt: result.invitation.createdAt,
      email: result.invitation.email,
      expiresAt: result.invitation.expiresAt,
      id: result.invitation.id,
      organizationId: result.invitation.organizationId,
      role: result.invitation.role,
    },
    sharePath: `/dashboard/organizations/invitations/accept#token=${rawToken}`,
  };
};

export const revokeOrganizationInvitation = async ({
  actor,
  invitationId,
  organizationId,
}: {
  actor: OrganizationActor;
  invitationId: string;
  organizationId: string;
}) => {
  await requireOrganizationRole({
    action: "read_invitations",
    organizationId,
    userId: actor.id,
  });
  const invitation = await OrganizationRepository.findInvitation(
    organizationId,
    invitationId,
  );

  if (!invitation) {
    throw new OrganizationNotFoundError();
  }

  await requireOrganizationRole({
    action:
      invitation.role === "admin"
        ? "revoke_admin_invitation"
        : "revoke_member_invitation",
    organizationId,
    userId: actor.id,
  });
  const revoked = await OrganizationRepository.revokeInvitation(
    organizationId,
    invitationId,
  );

  if (!revoked) {
    throw new OrganizationNotFoundError();
  }

  logger.info("Organization security event", {
    action: "invitation_revoked",
    actorUserId: actor.id,
    invitationId,
    organizationId,
    outcome: "succeeded",
  });

  return revoked;
};

export const acceptOrganizationInvitation = async (
  actor: OrganizationActor,
  token: string,
) => {
  const email = requirePermanentConfirmedEmail(actor);
  const result = await OrganizationRepository.consumeInvitation({
    email,
    tokenHash: hashInvitationToken(token),
    userId: actor.id,
  });

  if (!result) {
    logger.warn("Organization security event", {
      action: "invitation_accept",
      actorUserId: actor.id,
      outcome: "denied",
    });
    throw new InvalidOrganizationInvitationError();
  }

  logger.info("Organization security event", {
    action: "invitation_accept",
    actorUserId: actor.id,
    invitationId: result.invitationId,
    organizationId: result.membership.organizationId,
    outcome: "succeeded",
  });

  return result.membership;
};
