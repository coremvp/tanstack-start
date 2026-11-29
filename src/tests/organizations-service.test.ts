import { beforeEach, describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));
mock.module("@/lib/logger", () => ({
  createLogger: () => ({
    debug: () => undefined,
    error: () => undefined,
    info: () => undefined,
    warn: () => undefined,
  }),
}));

const roles = new Map<string, "owner" | "admin" | "member">();
let createdInvitationValues: Record<string, unknown> | null = null;
let consumedInvitationValues: Record<string, unknown> | null = null;

const roleKey = (userId: string, organizationId: string) =>
  `${organizationId}:${userId}`;

const OrganizationRepository = {
  consumeInvitation: mock(
    async (
      values: Record<string, unknown>,
    ): Promise<{
      invitationId: string;
      membership: { organizationId: string; role: "member"; userId: string };
    } | null> => {
      consumedInvitationValues = values;
      return {
        invitationId: "00000000-0000-4000-8000-000000000099",
        membership: {
          organizationId: "00000000-0000-4000-8000-000000000001",
          role: "member" as const,
          userId: values.userId as string,
        },
      };
    },
  ),
  create: mock(
    async ({ name, ownerUserId }: { name: string; ownerUserId: string }) => ({
      id: "00000000-0000-4000-8000-000000000001",
      name,
      ownerUserId,
    }),
  ),
  createInvitation: mock(async (values: Record<string, unknown>) => {
    createdInvitationValues = values;
    return {
      invitation: {
        createdAt: new Date("2030-01-01T00:00:00.000Z"),
        email: values.email,
        expiresAt: values.expiresAt,
        id: "00000000-0000-4000-8000-000000000099",
        organizationId: values.organizationId,
        role: values.role,
      },
      state: "created" as const,
    };
  }),
  findRole: mock(
    async (userId: string, organizationId: string) =>
      roles.get(roleKey(userId, organizationId)) ?? null,
  ),
  findForUser: mock(async () => ({ kind: "team" as const })),
  removeMembership: mock(async (organizationId: string, userId: string) => {
    const role = roles.get(roleKey(userId, organizationId));
    roles.delete(roleKey(userId, organizationId));
    return role ? { organizationId, role, userId } : null;
  }),
  updateMembershipRole: mock(
    async (
      organizationId: string,
      userId: string,
      role: "admin" | "member",
    ) => {
      roles.set(roleKey(userId, organizationId), role);
      return { organizationId, role, userId };
    },
  ),
};

mock.module("@/lib/db/repositories/organization.repository", () => ({
  OrganizationRepository,
}));

const {
  acceptOrganizationInvitation,
  changeOrganizationMembershipRole,
  createOrganizationInvitation,
  InvalidOrganizationInvitationError,
  OrganizationAuthorizationError,
  OrganizationConflictError,
  OrganizationUnauthenticatedError,
  removeOrganizationMember,
} = await import("@/services/organizations");

const organizationId = "00000000-0000-4000-8000-000000000001";
const owner = {
  email: "owner@example.com",
  emailConfirmedAt: "2029-01-01T00:00:00.000Z",
  id: "00000000-0000-4000-8000-000000000010",
  isAnonymous: false,
};
const admin = {
  email: "admin@example.com",
  emailConfirmedAt: "2029-01-01T00:00:00.000Z",
  id: "00000000-0000-4000-8000-000000000011",
  isAnonymous: false,
};

beforeEach(() => {
  roles.clear();
  roles.set(roleKey(owner.id, organizationId), "owner");
  roles.set(roleKey(admin.id, organizationId), "admin");
  createdInvitationValues = null;
  consumedInvitationValues = null;
  OrganizationRepository.consumeInvitation.mockClear();
  OrganizationRepository.createInvitation.mockClear();
  OrganizationRepository.findRole.mockClear();
  OrganizationRepository.removeMembership.mockClear();
});

describe("organization service authorization lifecycle", () => {
  test("demotion takes effect on the next authorization decision", async () => {
    await changeOrganizationMembershipRole({
      actor: owner,
      organizationId,
      role: "member",
      userId: admin.id,
    });

    let error: unknown;
    try {
      await createOrganizationInvitation({
        actor: admin,
        email: "next@example.com",
        organizationId,
        role: "member",
      });
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof OrganizationAuthorizationError).toBe(true);
    expect(OrganizationRepository.createInvitation.mock.calls.length).toBe(0);
  });

  test("removal takes effect on the next authorization decision", async () => {
    await removeOrganizationMember({
      actor: owner,
      organizationId,
      userId: admin.id,
    });

    let error: unknown;
    try {
      await createOrganizationInvitation({
        actor: admin,
        email: "next@example.com",
        organizationId,
        role: "member",
      });
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof OrganizationAuthorizationError).toBe(true);
    expect(OrganizationRepository.createInvitation.mock.calls.length).toBe(0);
  });

  test("canonical owner removal fails closed before a membership delete", async () => {
    let error: unknown;
    try {
      await removeOrganizationMember({
        actor: owner,
        organizationId,
        userId: owner.id,
      });
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof OrganizationConflictError).toBe(true);
    expect(OrganizationRepository.removeMembership.mock.calls.length).toBe(0);
  });

  test("lower roles and cross-organization identifiers are denied before target lookup", async () => {
    const member = {
      ...admin,
      id: "00000000-0000-4000-8000-000000000012",
    };
    roles.set(roleKey(member.id, organizationId), "member");

    for (const [actor, requestedOrganizationId] of [
      [member, organizationId],
      [admin, "00000000-0000-4000-8000-000000000002"],
    ] as const) {
      OrganizationRepository.findRole.mockClear();
      let error: unknown;
      try {
        await removeOrganizationMember({
          actor,
          organizationId: requestedOrganizationId,
          userId: owner.id,
        });
      } catch (caughtError) {
        error = caughtError;
      }

      expect(error instanceof OrganizationAuthorizationError).toBe(true);
      expect(OrganizationRepository.findRole.mock.calls.length).toBe(1);
      expect(OrganizationRepository.findRole.mock.calls[0]).toEqual([
        actor.id,
        requestedOrganizationId,
      ]);
    }
  });
});

describe("organization invitation secrets", () => {
  test("stores only a SHA-256 token hash and returns the raw token only in a fragment", async () => {
    const result = await createOrganizationInvitation({
      actor: owner,
      email: " Invitee@Example.com ",
      organizationId,
      role: "admin",
    });

    expect(createdInvitationValues?.email).toBe("invitee@example.com");
    expect(createdInvitationValues?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(result.sharePath).toMatch(
      /^\/dashboard\/organizations\/invitations\/accept#token=[A-Za-z0-9_-]{43}$/,
    );
    expect(
      result.sharePath.includes(String(createdInvitationValues?.tokenHash)),
    ).toBe(false);
  });

  test("acceptance requires a confirmed non-anonymous email", async () => {
    for (const actor of [
      { ...admin, emailConfirmedAt: null },
      { ...admin, isAnonymous: true },
      { ...admin, email: null },
    ]) {
      let error: unknown;
      try {
        await acceptOrganizationInvitation(actor, "a".repeat(43));
      } catch (caughtError) {
        error = caughtError;
      }

      expect(error instanceof OrganizationUnauthenticatedError).toBe(true);
    }

    expect(OrganizationRepository.consumeInvitation.mock.calls.length).toBe(0);
  });

  test("acceptance passes normalized identity and a hash-only token to persistence", async () => {
    await acceptOrganizationInvitation(
      { ...admin, email: " Admin@Example.com " },
      "raw-invitation-token-that-is-long-enough-for-testing",
    );

    expect(consumedInvitationValues?.email).toBe("admin@example.com");
    expect(consumedInvitationValues?.tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(
      JSON.stringify(consumedInvitationValues).includes("raw-invitation-token"),
    ).toBe(false);
  });

  test("invalid persistence outcomes stay generic", async () => {
    OrganizationRepository.consumeInvitation.mockImplementationOnce(
      async () => null,
    );

    let error: unknown;
    try {
      await acceptOrganizationInvitation(admin, "a".repeat(43));
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof InvalidOrganizationInvitationError).toBe(true);
    expect(error instanceof Error ? error.message : null).toBe(
      "Invitation is invalid or unavailable.",
    );
  });
});
