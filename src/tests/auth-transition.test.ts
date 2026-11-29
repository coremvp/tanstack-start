import { describe, expect, test } from "bun:test";
import { QueryClient } from "@tanstack/react-query";

import { getAuthErrorMessage } from "@/hooks/auth/auth-result";
import { reconcileAuthTransition } from "@/hooks/auth/reconcile-auth-transition";
import { AUTH_QUERY_KEY } from "@/hooks/auth/use-session";
import { USER_STATUS_QUERY_KEY } from "@/hooks/billing/use-user-status";
import { PROJECT_QUERY_KEY } from "@/hooks/projects/use-projects";

describe("auth transition state", () => {
  test("clears the session and user-status truth after an auth transition", () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(AUTH_QUERY_KEY, { user: { id: "stale-user" } });
    queryClient.setQueryData(USER_STATUS_QUERY_KEY, { authenticated: false });
    queryClient.setQueryData(
      [...PROJECT_QUERY_KEY, "stale-user", "list", false, null],
      { data: [{ id: "stale-project" }] },
    );

    reconcileAuthTransition(queryClient);

    expect(queryClient.getQueryData(AUTH_QUERY_KEY)).toBe(undefined);
    expect(queryClient.getQueryData(USER_STATUS_QUERY_KEY)).toBe(undefined);
    expect(queryClient.getQueriesData({ queryKey: PROJECT_QUERY_KEY })).toEqual(
      [],
    );
  });

  test("uses provider detail without navigating away from the form", () => {
    expect(
      getAuthErrorMessage(
        {
          redirectPath:
            "/signin?error=Sign%20in%20failed.&error_description=Invalid%20credentials",
        },
        "Safe fallback",
      ),
    ).toBe("Invalid credentials");
  });

  test("falls back safely for a malformed auth result", () => {
    expect(
      getAuthErrorMessage(
        { redirectPath: "http://[" },
        "Unable to sign in. Please try again.",
      ),
    ).toBe("Unable to sign in. Please try again.");
  });
});
