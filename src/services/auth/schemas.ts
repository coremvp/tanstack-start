import { z } from "zod";
import { isValidEmail } from "./email";

const emailSchema = z.string().trim().refine(isValidEmail);
export const emailSignInSchema = z.object({ email: emailSchema });
// Password sign-in accepts existing credentials unchanged; signup policy stays provider-owned.
export const passwordSignInSchema = emailSignInSchema.extend({
  password: z.string().min(1),
});
export const signUpSchema = passwordSignInSchema;
export const updateEmailSchema = emailSignInSchema;
export const updateNameSchema = z.object({
  fullName: z.string().trim(),
});
export const oauthSignInSchema = z.object({
  provider: z.enum(["google", "github"]),
});
