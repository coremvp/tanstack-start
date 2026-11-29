import { validateJson } from "@/api/validation";
import {
  emailSignInSchema,
  passwordSignInSchema,
  signUpSchema,
  updateEmailSchema,
  updateNameSchema,
  oauthSignInSchema,
} from "@/services/auth/schemas";
import { Hono, type Context } from "hono";
import { setCookie } from "hono/cookie";

import { createSameOriginJsonMutationGuard } from "@/api/middleware/same-origin-json";
import {
  signInWithEmail,
  signInWithOAuth,
  signInWithPassword,
  signOut,
  signUp,
  updateEmail,
  updateName,
} from "@/services/auth";

export const authRoutes = new Hono();

const accountMutationGuard = createSameOriginJsonMutationGuard({
  errorCode: "account_mutation_denied",
  errorMessage: "Account mutation denied.",
  loggerName: "AccountMutationGuard",
  resourceType: "account",
});

authRoutes.use("/email/update", accountMutationGuard);
authRoutes.use("/name/update", accountMutationGuard);

authRoutes.post("/email/update", validateJson(updateEmailSchema), async (c) => {
  const result = await updateEmail(c.req.valid("json"));

  return c.json(result, result.ok ? 200 : 400);
});

authRoutes.post("/name/update", validateJson(updateNameSchema), async (c) => {
  const result = await updateName(c.req.valid("json"));

  return c.json(result, result.ok ? 200 : 400);
});

authRoutes.post("/oauth", validateJson(oauthSignInSchema), async (c) => {
  const result = await signInWithOAuth(c.req.valid("json"));

  return c.json(result, result.ok ? 200 : 400);
});

authRoutes.post(
  "/sign-in/email",
  validateJson(emailSignInSchema),
  async (c) => {
    const result = await signInWithEmail(c.req.valid("json"));

    if (result.ok && result.preferredView) {
      setCookie(c, "preferredSignInView", result.preferredView, { path: "/" });
    }

    return c.json(result, result.ok ? 200 : 400);
  },
);

authRoutes.post(
  "/sign-in/password",
  validateJson(passwordSignInSchema),
  async (c) => {
    const result = await signInWithPassword(c.req.valid("json"));

    if (result.ok && result.preferredView) {
      setCookie(c, "preferredSignInView", result.preferredView, { path: "/" });
    }

    return c.json(result, result.ok ? 200 : 400);
  },
);

const handleSignOut = async (c: Context) => {
  const result = await signOut();
  return c.json(result, result.ok ? 200 : 400);
};

authRoutes.post("/sign-out", handleSignOut);
authRoutes.post("/signout", handleSignOut);

authRoutes.post("/sign-up", validateJson(signUpSchema), async (c) => {
  const result = await signUp(c.req.valid("json"));

  return c.json(result, result.ok ? 200 : 400);
});
