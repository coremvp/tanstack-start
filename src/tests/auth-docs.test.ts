import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";

import { getStatusRedirect } from "@/utils/helpers";

describe("authentication customer documentation", () => {
  test("tracks auth callback routes and API redirect results", async () => {
    const [authentication, apiRoutes] = await Promise.all([
      readFile("src/content/docs/features/authentication.mdx", "utf8"),
      readFile("src/content/docs/reference/api-routes.mdx", "utf8"),
    ]);
    expect(authentication).toContain("`/auth/callback`");
    expect(authentication).toContain("`/auth/reset-password`");
    const redirectPaths = [...apiRoutes.matchAll(/```json\s*([\s\S]*?)```/g)]
      .map((match) => JSON.parse(match[1]) as { redirectPath?: string })
      .flatMap((example) =>
        example.redirectPath ? [example.redirectPath] : [],
      );

    const immediateSignupRedirect = getStatusRedirect(
      "/pricing",
      "Success!",
      "You are now signed in.",
    );
    const confirmationSignupRedirect = getStatusRedirect(
      "/",
      "Success!",
      "Please check your email for a confirmation link. You may now close this tab.",
    );
    const passwordSigninRedirect = getStatusRedirect(
      "/dashboard",
      "Success!",
      "You are now signed in.",
    );

    expect(redirectPaths).toContain(immediateSignupRedirect);
    expect(apiRoutes).toContain(`\`${confirmationSignupRedirect}\``);
    expect(redirectPaths).toContain(passwordSigninRedirect);
  });
});
