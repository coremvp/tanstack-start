import { relations, sql } from "drizzle-orm";
import {
  check,
  index,
  jsonb,
  pgSchema,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { JsonValue } from "../types";

const auth = pgSchema("auth");

export const organizationMembershipRoles = ["admin", "member"] as const;
export const organizationRoles = [
  "owner",
  ...organizationMembershipRoles,
] as const;

export type OrganizationMembershipRole =
  (typeof organizationMembershipRoles)[number];
export type OrganizationRole = (typeof organizationRoles)[number];

export const authUsers = auth.table("users", {
  email: text("email"),
  id: uuid("id").primaryKey(),
  rawUserMetaData: jsonb("raw_user_meta_data").$type<JsonValue>(),
});

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    kind: text("kind", { enum: ["personal", "team"] })
      .notNull()
      .default("team"),
    ownerUserId: uuid("owner_user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "organizations_name_valid",
      sql`${table.name} = btrim(${table.name}) and char_length(${table.name}) between 1 and 80`,
    ),
    check(
      "organizations_kind_valid",
      sql`${table.kind} in ('personal', 'team')`,
    ),
    uniqueIndex("organizations_one_personal_per_owner_idx")
      .on(table.ownerUserId)
      .where(sql`${table.kind} = 'personal'`),
  ],
);

export const organizationMemberships = pgTable(
  "organization_memberships",
  {
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    role: text("role", { enum: organizationMembershipRoles }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.organizationId, table.userId] }),
    check(
      "organization_memberships_role_valid",
      sql`${table.role} in ('admin', 'member')`,
    ),
    index("organization_memberships_user_organization_idx").on(
      table.userId,
      table.organizationId,
    ),
  ],
);

export const organizationInvitations = pgTable(
  "organization_invitations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    organizationId: uuid("organization_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    email: text("email").notNull(),
    role: text("role", { enum: organizationMembershipRoles }).notNull(),
    tokenHash: text("token_hash")
      .notNull()
      .unique("organization_invitations_token_hash_unique"),
    invitedBy: uuid("invited_by").references(() => authUsers.id, {
      onDelete: "set null",
    }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      "organization_invitations_email_valid",
      sql`${table.email} = lower(btrim(${table.email})) and char_length(${table.email}) between 3 and 320`,
    ),
    check(
      "organization_invitations_role_valid",
      sql`${table.role} in ('admin', 'member')`,
    ),
    check(
      "organization_invitations_token_hash_valid",
      sql`${table.tokenHash} ~ '^[0-9a-f]{64}$'`,
    ),
    check(
      "organization_invitations_expiry_valid",
      sql`${table.expiresAt} > ${table.createdAt}`,
    ),
    unique("organization_invitations_organization_email_unique").on(
      table.organizationId,
      table.email,
    ),
    index("organization_invitations_organization_idx").on(table.organizationId),
  ],
);

export const organizationsRelations = relations(organizations, ({ many }) => ({
  invitations: many(organizationInvitations),
  memberships: many(organizationMemberships),
}));

export const organizationMembershipsRelations = relations(
  organizationMemberships,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [organizationMemberships.organizationId],
      references: [organizations.id],
    }),
  }),
);

export const organizationInvitationsRelations = relations(
  organizationInvitations,
  ({ one }) => ({
    organization: one(organizations, {
      fields: [organizationInvitations.organizationId],
      references: [organizations.id],
    }),
  }),
);

export type Organization = typeof organizations.$inferSelect;
export type NewOrganization = typeof organizations.$inferInsert;
export type OrganizationMembership =
  typeof organizationMemberships.$inferSelect;
export type NewOrganizationMembership =
  typeof organizationMemberships.$inferInsert;
export type OrganizationInvitation =
  typeof organizationInvitations.$inferSelect;
export type NewOrganizationInvitation =
  typeof organizationInvitations.$inferInsert;
