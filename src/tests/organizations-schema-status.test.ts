import { describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));

let rows: Array<{ table_name: string }> = [];
let databaseError: Error | null = null;

mock.module("@/lib/db/database", () => ({
  getDb: () => ({
    execute: async () => {
      if (databaseError) {
        throw databaseError;
      }

      return rows;
    },
  }),
}));

const { getOrganizationsSchemaStatus, OrganizationsSchemaMisconfiguredError } =
  await import("@/lib/db/repositories/organization.repository");

describe("organizations schema status", () => {
  test("treats 0/3 organization tables as missing", async () => {
    rows = [];
    databaseError = null;

    expect(await getOrganizationsSchemaStatus()).toEqual({
      state: "missing",
      presentTables: [],
    });
  });

  test("treats exactly 3/3 expected tables as ready", async () => {
    rows = [
      { table_name: "organization_invitations" },
      { table_name: "organization_memberships" },
      { table_name: "organizations" },
    ];
    databaseError = null;

    expect(await getOrganizationsSchemaStatus()).toEqual({
      state: "ready",
      presentTables: [
        "organization_invitations",
        "organization_memberships",
        "organizations",
      ],
    });
  });

  test("fails closed on a partial schema", async () => {
    rows = [{ table_name: "organizations" }];
    databaseError = null;

    let error: unknown;
    try {
      await getOrganizationsSchemaStatus();
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof OrganizationsSchemaMisconfiguredError).toBe(true);
  });

  test("does not misreport a database failure as missing", async () => {
    rows = [];
    databaseError = new Error("database unavailable");

    let error: unknown;
    try {
      await getOrganizationsSchemaStatus();
    } catch (caughtError) {
      error = caughtError;
    }

    expect(error instanceof Error ? error.message : null).toBe(
      "database unavailable",
    );
    databaseError = null;
  });
});
