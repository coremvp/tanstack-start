export type Organization = {
  createdAt: string;
  id: string;
  kind: "personal" | "team";
  name: string;
  ownerUserId: string;
  role?: "owner" | "admin" | "member";
  updatedAt: string;
};

export type OrganizationMember = {
  email: string | null;
  fullName: string | null;
  role: "owner" | "admin" | "member";
  userId: string;
};

export type OrganizationInvitation = {
  email: string;
  expiresAt: string;
  id: string;
  role: "admin" | "member";
};

type ApiErrorBody = {
  error?: string;
  message?: string;
};

export class OrganizationApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "OrganizationApiError";
  }
}

export async function organizationRequest<Data>(
  path: string,
  init?: RequestInit,
): Promise<Data> {
  const response = await fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });
  const body = (await response.json().catch(() => null)) as
    | { data?: Data; ok?: boolean }
    | ApiErrorBody
    | null;

  if (!response.ok || !body || !("data" in body)) {
    const error = body as ApiErrorBody | null;
    throw new OrganizationApiError(
      response.status,
      error?.error ?? "organization_request_failed",
      error?.message ?? "Organization request failed.",
    );
  }

  return body.data as Data;
}
