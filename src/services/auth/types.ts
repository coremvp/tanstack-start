export type AuthPreferredView = "email_signin" | "password_signin";

export type AuthRedirectResult = {
  ok: boolean;
  redirectPath: string;
  preferredView?: AuthPreferredView;
};

export type AuthBaseResult = Omit<AuthRedirectResult, "preferredView">;

export type OAuthProvider = "google" | "github";

export type OAuthSignInResult =
  | { ok: true; redirectUrl: string }
  | AuthBaseResult;

export type EmailSignInParams = {
  email: string;
};

export type PasswordSignInParams = {
  email: string;
  password: string;
};

export type OAuthSignInParams = {
  provider: OAuthProvider;
};

export type SignUpParams = {
  email: string;
  password: string;
};

export type UpdateEmailParams = {
  email: string;
};

export type UpdateNameParams = {
  fullName: string;
};
