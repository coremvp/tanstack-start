import { afterEach, describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));

let authenticated = true;
const createOrganization = mock(async (_actor: unknown, name: string) => ({
  id: "00000000-0000-4000-8000-000000000001",
  name,
}));
const listOrganizations = mock(async () => []);

class OrganizationAuthorizationError extends Error {
  readonly code = "organization_access_denied";
}
class OrganizationConflictError extends Error {
  readonly code = "organization_conflict";
}
class OrganizationNotFoundError extends Error {
  readonly code = "organization_not_found";
}
class OrganizationUnauthenticatedError extends Error {
  readonly code = "organization_unauthenticated";
}
class InvalidOrganizationInvitationError extends Error {
  readonly code = "invalid_organization_invitation";
}

let actorReads = 0;
mock.module("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => {
        actorReads += 1;
        return {
          data: {
            user: authenticated
              ? {
                  email: "owner@example.com",
                  email_confirmed_at: "2029-01-01T00:00:00.000Z",
                  id: "00000000-0000-4000-8000-000000000010",
                  is_anonymous: false,
                }
              : null,
          },
          error: authenticated ? null : new Error("unauthenticated"),
        };
      },
    },
  }),
}));

mock.module("@/services/organizations", () => ({
  acceptOrganizationInvitation: async () => ({}),
  changeOrganizationMembershipRole: async () => ({}),
  createOrganization,
  createOrganizationInvitation: async () => ({}),
  getOrganization: async () => ({}),
  InvalidOrganizationInvitationError,
  listOrganizationInvitations: async () => [],
  listOrganizationMembers: async () => [],
  listOrganizations,
  OrganizationAuthorizationError,
  OrganizationConflictError,
  OrganizationNotFoundError,
  OrganizationUnauthenticatedError,
  removeOrganizationMember: async () => ({}),
  revokeOrganizationInvitation: async () => ({}),
}));

const { organizationRoutes } = await import("@/api/routes/organizations");

const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;

afterEach(() => {
  authenticated = true;
  createOrganization.mockClear();
  listOrganizations.mockClear();
  process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
});

const organizationRequest = (
  path: string,
  {
    body,
    contentType = "application/json",
    method = "POST",
    origin,
    referer,
    secFetchSite,
  }: {
    body?: object;
    contentType?: string;
    method?: string;
    origin?: string;
    referer?: string;
    secFetchSite?: string;
  } = {},
) => {
  const headers = new Headers();
  if (contentType) headers.set("content-type", contentType);
  if (origin) headers.set("origin", origin);
  if (referer) headers.set("referer", referer);
  if (secFetchSite) headers.set("sec-fetch-site", secFetchSite);

  return new Request(`https://app.example.com${path}`, {
    body: body ? JSON.stringify(body) : undefined,
    headers,
    method,
  });
};

describe("organization mutation boundary", () => {
  test("rejects cross-origin mutation before auth or service work", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const response = await organizationRoutes.request(
      organizationRequest("/organizations", {
        body: { name: "Acme" },
        origin: "https://attacker.example",
        secFetchSite: "cross-site",
      }),
    );

    expect(response.status).toBe(403);
    expect(createOrganization.mock.calls.length).toBe(0);
  });

  test("rejects missing origin and referer instead of relying on SameSite", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const response = await organizationRoutes.request(
      organizationRequest("/organizations", { body: { name: "Acme" } }),
    );

    expect(response.status).toBe(403);
    expect(createOrganization.mock.calls.length).toBe(0);
  });

  test("rejects non-JSON organization writes before service work", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const response = await organizationRoutes.request(
      organizationRequest("/organizations", {
        body: { name: "Acme" },
        contentType: "text/plain",
        origin: "https://app.example.com",
      }),
    );

    expect(response.status).toBe(403);
    expect(createOrganization.mock.calls.length).toBe(0);
  });

  test("allows a same-origin JSON mutation and referer fallback", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const originResponse = await organizationRoutes.request(
      organizationRequest("/organizations", {
        body: { name: "Acme" },
        origin: "https://app.example.com",
        secFetchSite: "same-origin",
      }),
    );
    const refererResponse = await organizationRoutes.request(
      organizationRequest("/organizations", {
        body: { name: "Beta" },
        referer: "https://app.example.com/dashboard/organizations",
      }),
    );

    expect(originResponse.status).toBe(201);
    expect(refererResponse.status).toBe(201);
    expect(createOrganization.mock.calls.length).toBe(2);
  });
});

describe("organization request validation", () => {
  test("rejects all invalid body and identifier shapes before actor/provider reads", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const id = "00000000-0000-4000-8000-000000000001";
    const cases: Array<[string, string, string | undefined]> = [
      ["POST", "/organizations", "{malformed"],
      ["POST", "/organizations", JSON.stringify({ name: "   " })],
      ["POST", "/organizations", JSON.stringify({ name: 42 })],
      ["GET", "/organizations/invalid", undefined],
      ["GET", "/organizations/invalid/members", undefined],
      [
        "PATCH",
        `/organizations/${id}/members/invalid`,
        JSON.stringify({ role: "admin" }),
      ],
      [
        "PATCH",
        `/organizations/${id}/members/${id}`,
        JSON.stringify({ role: "owner" }),
      ],
      ["DELETE", `/organizations/${id}/members/invalid`, undefined],
      ["GET", "/organizations/invalid/invitations", undefined],
      [
        "POST",
        `/organizations/${id}/invitations`,
        JSON.stringify({ email: "bad", role: "member" }),
      ],
      [
        "POST",
        `/organizations/${id}/invitations`,
        JSON.stringify({ email: "a@example.com", role: "owner" }),
      ],
      ["DELETE", `/organizations/${id}/invitations/invalid`, undefined],
      [
        "POST",
        "/organization-invitations/accept",
        JSON.stringify({ token: "short" }),
      ],
      [
        "POST",
        "/organization-invitations/accept",
        JSON.stringify({ token: 42 }),
      ],
    ];
    for (const [method, path, body] of cases) {
      const before = actorReads;
      const response = await organizationRoutes.request(
        new Request(`https://app.example.com${path}`, {
          method,
          body,
          headers: {
            "content-type": "application/json",
            origin: "https://app.example.com",
          },
        }),
      );
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        ok: false,
        error: "invalid_request",
        message: "Invalid request.",
      });
      expect(actorReads).toBe(before);
    }
  });
});

describe("organization route authentication", () => {
  test("allows safe readers without origin headers but still requires auth", async () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
    const allowed = await organizationRoutes.request("/organizations");
    authenticated = false;
    const denied = await organizationRoutes.request("/organizations");

    expect(allowed.status).toBe(200);
    expect(denied.status).toBe(401);
    expect(allowed.headers.get("cache-control")).toBe(
      "private, no-store, no-cache, max-age=0, must-revalidate",
    );
  });
});
