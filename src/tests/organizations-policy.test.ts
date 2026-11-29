import { describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));

const { canPerformOrganizationAction } = await import(
  "@/services/organizations/policy"
);

describe("organization role policy", () => {
  test("denies unaffiliated users by default", () => {
    expect(canPerformOrganizationAction(null, "read_organization")).toBe(false);
    expect(canPerformOrganizationAction(null, "remove_member")).toBe(false);
  });

  test("keeps owner-only role and admin lifecycle actions owner-only", () => {
    for (const action of [
      "invite_admin",
      "revoke_admin_invitation",
      "change_membership_role",
      "remove_admin",
    ] as const) {
      expect(canPerformOrganizationAction("owner", action)).toBe(true);
      expect(canPerformOrganizationAction("admin", action)).toBe(false);
      expect(canPerformOrganizationAction("member", action)).toBe(false);
    }
  });

  test("allows admins to manage members but not administrators", () => {
    expect(canPerformOrganizationAction("admin", "invite_member")).toBe(true);
    expect(canPerformOrganizationAction("admin", "remove_member")).toBe(true);
    expect(canPerformOrganizationAction("admin", "remove_admin")).toBe(false);
    expect(
      canPerformOrganizationAction("admin", "change_membership_role"),
    ).toBe(false);
  });

  test("limits members to organization readers", () => {
    expect(canPerformOrganizationAction("member", "read_organization")).toBe(
      true,
    );
    expect(canPerformOrganizationAction("member", "read_members")).toBe(true);
    expect(canPerformOrganizationAction("member", "read_invitations")).toBe(
      false,
    );
    expect(canPerformOrganizationAction("member", "invite_member")).toBe(false);
  });

  test("lets owners and admins manage Projects while members only read", () => {
    for (const role of ["owner", "admin"] as const) {
      for (const action of [
        "read_project",
        "create_project",
        "rename_project",
        "archive_project",
        "restore_project",
      ] as const) {
        expect(canPerformOrganizationAction(role, action)).toBe(true);
      }
    }
    expect(canPerformOrganizationAction("member", "read_project")).toBe(true);
    for (const action of [
      "create_project",
      "rename_project",
      "archive_project",
      "restore_project",
    ] as const) {
      expect(canPerformOrganizationAction("member", action)).toBe(false);
      expect(canPerformOrganizationAction(null, action)).toBe(false);
    }
  });
});
