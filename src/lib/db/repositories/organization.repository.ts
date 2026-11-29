import '@tanstack/react-start/server-only';

import { and, asc, eq, gt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";

import { getDb } from "../database";
import {
  authUsers,
  organizationInvitations,
  organizationMemberships,
  organizations,
  type NewOrganizationInvitation,
  type NewOrganization,
  type OrganizationMembershipRole,
  type OrganizationRole,
} from "../models/organizations";

const organizationAuthUsers = alias(authUsers, "organization_auth_users");
const organizationAuthDisplayName = sql<string | null>`
  nullif(btrim(${organizationAuthUsers.rawUserMetaData}->>'full_name'), '')
`;

const expectedOrganizationTables = [
  "organization_invitations",
  "organization_memberships",
  "organizations",
] as const;

export class OrganizationsSchemaMisconfiguredError extends Error {
  readonly code = "organizations_schema_misconfigured";

  constructor(readonly presentTables: readonly string[]) {
    super(
      `Organizations schema is partial: found ${presentTables.length} of ${expectedOrganizationTables.length} tables.`,
    );
    this.name = "OrganizationsSchemaMisconfiguredError";
  }
}

export class OrganizationsSchemaMissingError extends Error {
  readonly code = "organizations_schema_missing";

  constructor() {
    super("Organizations schema is unavailable.");
    this.name = "OrganizationsSchemaMissingError";
  }
}

class InvalidInvitationTransactionError extends Error {}

const readPresentOrganizationTables = async () => {
  const db = getDb();
  const result = await db.execute<{ table_name: string }>(sql`
    select table_name
    from information_schema.tables
    where table_schema = 'public'
      and table_name in (
        'organizations',
        'organization_memberships',
        'organization_invitations'
      )
    order by table_name
  `);

  return Array.from(result, (row) => row.table_name);
};

export type OrganizationsSchemaStatus =
  | { state: "missing"; presentTables: readonly [] }
  | {
      state: "ready";
      presentTables: readonly [
        "organization_invitations",
        "organization_memberships",
        "organizations",
      ];
    };

export const getOrganizationsSchemaStatus =
  async (): Promise<OrganizationsSchemaStatus> => {
    const presentTables = await readPresentOrganizationTables();

    if (presentTables.length === 0) {
      return { state: "missing", presentTables: [] };
    }

    if (
      presentTables.length !== expectedOrganizationTables.length ||
      presentTables.some(
        (table, index) => table !== expectedOrganizationTables[index],
      )
    ) {
      throw new OrganizationsSchemaMisconfiguredError(presentTables);
    }

    return {
      state: "ready",
      presentTables: expectedOrganizationTables,
    };
  };

export const requireOrganizationsSchema = async () => {
  const status = await getOrganizationsSchemaStatus();

  if (status.state === "missing") {
    throw new OrganizationsSchemaMissingError();
  }

  return status;
};

export const OrganizationRepository = {
  getSchemaStatus: getOrganizationsSchemaStatus,

  async ensurePersonal(userId: string) {
    await requireOrganizationsSchema();
    const db = getDb();
    await db
      .insert(organizations)
      .values({ kind: "personal", name: "Personal", ownerUserId: userId })
      .onConflictDoNothing({
        target: organizations.ownerUserId,
        where: sql`${organizations.kind} = 'personal'`,
      });
    const [organization] = await db
      .select()
      .from(organizations)
      .where(
        and(
          eq(organizations.ownerUserId, userId),
          eq(organizations.kind, "personal"),
        ),
      )
      .limit(1);
    if (!organization)
      throw new Error("Personal Organization provisioning failed.");
    return organization;
  },

  async create(values: Pick<NewOrganization, "name" | "ownerUserId">) {
    await requireOrganizationsSchema();
    const db = getDb();
    const [organization] = await db
      .insert(organizations)
      .values(values)
      .returning();

    if (!organization) {
      throw new Error("Organization creation failed.");
    }

    return organization;
  },

  async listForUser(userId: string) {
    await requireOrganizationsSchema();
    const db = getDb();

    const rows = await db
      .selectDistinct({
        membershipRole: organizationMemberships.role,
        organization: organizations,
      })
      .from(organizations)
      .leftJoin(
        organizationMemberships,
        and(
          eq(organizationMemberships.organizationId, organizations.id),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .where(
        or(
          eq(organizations.ownerUserId, userId),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .orderBy(asc(organizations.createdAt), asc(organizations.id));

    return rows.map(({ membershipRole, organization }) => ({
      ...organization,
      role:
        organization.ownerUserId === userId
          ? ("owner" as const)
          : (membershipRole ?? "member"),
    }));
  },

  async findForUser(userId: string, organizationId: string) {
    await requireOrganizationsSchema();
    const db = getDb();

    const [row] = await db
      .select({ organization: organizations })
      .from(organizations)
      .leftJoin(
        organizationMemberships,
        and(
          eq(organizationMemberships.organizationId, organizations.id),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .where(
        and(
          eq(organizations.id, organizationId),
          or(
            eq(organizations.ownerUserId, userId),
            eq(organizationMemberships.userId, userId),
          ),
        ),
      )
      .limit(1);

    return row?.organization ?? null;
  },

  async findRole(
    userId: string,
    organizationId: string,
  ): Promise<OrganizationRole | null> {
    await requireOrganizationsSchema();
    const db = getDb();
    const [row] = await db
      .select({
        membershipRole: organizationMemberships.role,
        ownerUserId: organizations.ownerUserId,
      })
      .from(organizations)
      .leftJoin(
        organizationMemberships,
        and(
          eq(organizationMemberships.organizationId, organizations.id),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .where(eq(organizations.id, organizationId))
      .limit(1);

    if (!row) {
      return null;
    }

    if (row.ownerUserId === userId) {
      return "owner";
    }

    return row.membershipRole;
  },

  async listMemberships(organizationId: string) {
    await requireOrganizationsSchema();
    const db = getDb();

    const [owner] = await db
      .select({
        email: organizationAuthUsers.email,
        fullName: organizationAuthDisplayName,
        userId: organizations.ownerUserId,
      })
      .from(organizations)
      .leftJoin(
        organizationAuthUsers,
        eq(organizationAuthUsers.id, organizations.ownerUserId),
      )
      .where(eq(organizations.id, organizationId))
      .limit(1);
    const memberships = await db
      .select({
        createdAt: organizationMemberships.createdAt,
        email: organizationAuthUsers.email,
        fullName: organizationAuthDisplayName,
        role: organizationMemberships.role,
        updatedAt: organizationMemberships.updatedAt,
        userId: organizationMemberships.userId,
      })
      .from(organizationMemberships)
      .leftJoin(
        organizationAuthUsers,
        eq(organizationAuthUsers.id, organizationMemberships.userId),
      )
      .where(eq(organizationMemberships.organizationId, organizationId));

    if (!owner) {
      return null;
    }

    return [
      {
        createdAt: null,
        email: owner.email,
        fullName: owner.fullName,
        role: "owner" as const,
        updatedAt: null,
        userId: owner.userId,
      },
      ...memberships,
    ];
  },

  async updateMembershipRole(
    organizationId: string,
    userId: string,
    role: OrganizationMembershipRole,
  ) {
    await requireOrganizationsSchema();
    const db = getDb();
    const [membership] = await db
      .update(organizationMemberships)
      .set({ role, updatedAt: new Date() })
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .returning();

    return membership ?? null;
  },

  async removeMembership(organizationId: string, userId: string) {
    await requireOrganizationsSchema();
    const db = getDb();
    const [membership] = await db
      .delete(organizationMemberships)
      .where(
        and(
          eq(organizationMemberships.organizationId, organizationId),
          eq(organizationMemberships.userId, userId),
        ),
      )
      .returning();

    return membership ?? null;
  },

  async listInvitations(organizationId: string) {
    await requireOrganizationsSchema();
    const db = getDb();

    return await db.query.organizationInvitations.findMany({
      orderBy: (fields, { desc }) => [desc(fields.createdAt)],
      where: (fields, { eq }) => eq(fields.organizationId, organizationId),
    });
  },

  async findInvitation(organizationId: string, invitationId: string) {
    await requireOrganizationsSchema();
    const db = getDb();

    return (
      (await db.query.organizationInvitations.findFirst({
        where: (fields, { and, eq }) =>
          and(
            eq(fields.id, invitationId),
            eq(fields.organizationId, organizationId),
          ),
      })) ?? null
    );
  },

  async createInvitation(
    values: Pick<
      NewOrganizationInvitation,
      | "email"
      | "expiresAt"
      | "invitedBy"
      | "organizationId"
      | "role"
      | "tokenHash"
    >,
  ) {
    await requireOrganizationsSchema();
    const db = getDb();

    return await db.transaction(async (transaction) => {
      const [existingUser] = await transaction
        .select({
          membershipUserId: organizationMemberships.userId,
          ownerUserId: organizations.ownerUserId,
          userId: authUsers.id,
        })
        .from(organizations)
        .leftJoin(
          authUsers,
          sql`lower(btrim(${authUsers.email})) = ${values.email}`,
        )
        .leftJoin(
          organizationMemberships,
          and(
            eq(organizationMemberships.organizationId, organizations.id),
            eq(organizationMemberships.userId, authUsers.id),
          ),
        )
        .where(eq(organizations.id, values.organizationId))
        .limit(1);

      if (!existingUser) {
        return { state: "organization_not_found" as const };
      }

      if (
        existingUser.userId === existingUser.ownerUserId ||
        existingUser.membershipUserId
      ) {
        return { state: "already_member" as const };
      }

      const existingInvitation =
        await transaction.query.organizationInvitations.findFirst({
          where: (fields, { and, eq }) =>
            and(
              eq(fields.organizationId, values.organizationId),
              eq(fields.email, values.email),
            ),
        });

      if (existingInvitation) {
        if (existingInvitation.expiresAt > new Date()) {
          return { state: "pending_exists" as const };
        }

        await transaction
          .delete(organizationInvitations)
          .where(eq(organizationInvitations.id, existingInvitation.id));
      }

      const [invitation] = await transaction
        .insert(organizationInvitations)
        .values(values)
        .returning();

      if (!invitation) {
        throw new Error("Organization invitation creation failed.");
      }

      return { invitation, state: "created" as const };
    });
  },

  async revokeInvitation(organizationId: string, invitationId: string) {
    await requireOrganizationsSchema();
    const db = getDb();
    const [invitation] = await db
      .delete(organizationInvitations)
      .where(
        and(
          eq(organizationInvitations.id, invitationId),
          eq(organizationInvitations.organizationId, organizationId),
        ),
      )
      .returning();

    return invitation ?? null;
  },

  async consumeInvitation({
    email,
    tokenHash,
    userId,
  }: {
    email: string;
    tokenHash: string;
    userId: string;
  }) {
    await requireOrganizationsSchema();
    const db = getDb();

    try {
      return await db.transaction(async (transaction) => {
        const [invitation] = await transaction
          .delete(organizationInvitations)
          .where(
            and(
              eq(organizationInvitations.tokenHash, tokenHash),
              gt(organizationInvitations.expiresAt, new Date()),
            ),
          )
          .returning();

        if (!invitation || invitation.email !== email) {
          throw new InvalidInvitationTransactionError();
        }

        const organization = await transaction.query.organizations.findFirst({
          where: (fields, { eq }) => eq(fields.id, invitation.organizationId),
        });
        const membership =
          await transaction.query.organizationMemberships.findFirst({
            where: (fields, { and, eq }) =>
              and(
                eq(fields.organizationId, invitation.organizationId),
                eq(fields.userId, userId),
              ),
          });

        if (
          !organization ||
          organization.ownerUserId === userId ||
          membership
        ) {
          throw new InvalidInvitationTransactionError();
        }

        const [createdMembership] = await transaction
          .insert(organizationMemberships)
          .values({
            organizationId: invitation.organizationId,
            role: invitation.role,
            userId,
          })
          .returning();

        if (!createdMembership) {
          throw new InvalidInvitationTransactionError();
        }

        return {
          invitationId: invitation.id,
          membership: createdMembership,
        };
      });
    } catch (error) {
      if (error instanceof InvalidInvitationTransactionError) {
        return null;
      }

      throw error;
    }
  },
};
