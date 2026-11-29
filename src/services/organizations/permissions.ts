import type { OrganizationRole } from "@/lib/db/models/organizations";

export const organizationActions = [
  "read_organization",
  "read_members",
  "manage_members",
  "read_invitations",
  "invite_member",
  "invite_admin",
  "revoke_member_invitation",
  "revoke_admin_invitation",
  "change_membership_role",
  "remove_member",
  "remove_admin",
  "read_project",
  "create_project",
  "rename_project",
  "archive_project",
  "restore_project",
] as const;

export type OrganizationAction = (typeof organizationActions)[number];

const allowedRolesByAction: Record<
  OrganizationAction,
  readonly OrganizationRole[]
> = {
  read_organization: ["owner", "admin", "member"],
  read_members: ["owner", "admin", "member"],
  manage_members: ["owner", "admin"],
  read_invitations: ["owner", "admin"],
  invite_member: ["owner", "admin"],
  invite_admin: ["owner"],
  revoke_member_invitation: ["owner", "admin"],
  revoke_admin_invitation: ["owner"],
  change_membership_role: ["owner"],
  remove_member: ["owner", "admin"],
  remove_admin: ["owner"],
  read_project: ["owner", "admin", "member"],
  create_project: ["owner", "admin"],
  rename_project: ["owner", "admin"],
  archive_project: ["owner", "admin"],
  restore_project: ["owner", "admin"],
};

export const canPerformOrganizationAction = (
  role: OrganizationRole | null,
  action: OrganizationAction,
) => role !== null && allowedRolesByAction[action].includes(role);
