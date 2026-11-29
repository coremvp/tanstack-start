import '@tanstack/react-start/server-only';

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getErrorRedirect, getStatusRedirect, getURL } from "@/utils/helpers";
import {
  type AuthBaseResult,
  type AuthRedirectResult,
  type EmailSignInParams,
  type OAuthSignInParams,
  type OAuthSignInResult,
  type PasswordSignInParams,
  type SignUpParams,
  type UpdateEmailParams,
  type UpdateNameParams,
} from "./types";
import { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/db";
import { isValidEmail } from "./email";
import { getPasswordMinimumError } from "./password";

type Supabase = SupabaseClient<Database>;

export const getUser = async (supabase: Supabase) => {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return user;
};

export async function signOut(): Promise<AuthBaseResult> {
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/",
        "Hmm... Something went wrong.",
        "You could not be signed out.",
      ),
    };
  }

  return {
    ok: true,
    redirectPath: "/signin",
  };
}

export async function signInWithEmail({
  email,
}: EmailSignInParams): Promise<AuthRedirectResult> {
  if (!isValidEmail(email)) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signin",
        "Invalid email address.",
        "Please try again.",
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOtp({
    email,
    options: {
      emailRedirectTo: getURL("/auth/callback"),
      shouldCreateUser: true,
    },
  });

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signin",
        "You could not be signed in.",
        error.message,
      ),
    };
  }

  if (data) {
    return {
      ok: true,
      preferredView: "email_signin",
      redirectPath: getStatusRedirect(
        "/signin",
        "Success!",
        "Please check your email for a magic link. You may now close this tab.",
        true,
      ),
    };
  }

  return {
    ok: false,
    redirectPath: getErrorRedirect(
      "/signin",
      "Hmm... Something went wrong.",
      "You could not be signed in.",
    ),
  };
}

export async function signInWithPassword({
  email,
  password,
}: PasswordSignInParams): Promise<AuthRedirectResult> {
  const supabase = await createSupabaseServerClient();
  const { error, data } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signin",
        "Sign in failed.",
        error.message,
      ),
    };
  }

  if (data.user) {
    return {
      ok: true,
      preferredView: "password_signin",
      redirectPath: getStatusRedirect(
        "/dashboard",
        "Success!",
        "You are now signed in.",
      ),
    };
  }

  return {
    ok: false,
    redirectPath: getErrorRedirect(
      "/signin",
      "Hmm... Something went wrong.",
      "You could not be signed in.",
    ),
  };
}

export async function signUp({
  email,
  password,
}: SignUpParams): Promise<AuthBaseResult> {
  if (!isValidEmail(email)) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signup",
        "Invalid email address.",
        "Please try again.",
      ),
    };
  }

  const passwordError = getPasswordMinimumError(password);
  if (passwordError) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signup",
        "Sign up failed.",
        passwordError,
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const { error, data } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: getURL("/auth/callback"),
    },
  });

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signup",
        "Sign up failed.",
        error.message,
      ),
    };
  }

  if (data.session) {
    return {
      ok: true,
      redirectPath: getStatusRedirect(
        "/pricing",
        "Success!",
        "You are now signed in.",
      ),
    };
  }

  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signup",
        "Sign up failed.",
        "There is already an account associated with this email address. Try signing in instead.",
      ),
    };
  }

  if (data.user) {
    return {
      ok: true,
      redirectPath: getStatusRedirect(
        "/",
        "Success!",
        "Please check your email for a confirmation link. You may now close this tab.",
      ),
    };
  }

  return {
    ok: false,
    redirectPath: getErrorRedirect(
      "/signup",
      "Hmm... Something went wrong.",
      "You could not be signed up.",
    ),
  };
}

export async function updateEmail({
  email,
}: UpdateEmailParams): Promise<AuthBaseResult> {
  if (!isValidEmail(email)) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/dashboard/account",
        "Your email could not be updated.",
        "Invalid email address.",
      ),
    };
  }

  const supabase = await createSupabaseServerClient();
  const callbackUrl = getURL(
    getStatusRedirect(
      "/dashboard/account",
      "Success!",
      "Your email has been updated.",
    ),
  );

  const { error } = await supabase.auth.updateUser(
    { email },
    {
      emailRedirectTo: callbackUrl,
    },
  );

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/dashboard/account",
        "Your email could not be updated.",
        error.message,
      ),
    };
  }

  return {
    ok: true,
    redirectPath: getStatusRedirect(
      "/dashboard/account",
      "Confirmation emails sent.",
      "You will need to confirm the update by clicking the links sent to both the old and new email addresses.",
    ),
  };
}

export async function updateName({
  fullName,
}: UpdateNameParams): Promise<AuthBaseResult> {
  const supabase = await createSupabaseServerClient();
  const { error, data } = await supabase.auth.updateUser({
    data: { full_name: fullName },
  });

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/dashboard/account",
        "Your name could not be updated.",
        error.message,
      ),
    };
  }

  if (data.user) {
    return {
      ok: true,
      redirectPath: getStatusRedirect(
        "/dashboard/account",
        "Success!",
        "Your name has been updated.",
      ),
    };
  }

  return {
    ok: false,
    redirectPath: getErrorRedirect(
      "/dashboard/account",
      "Hmm... Something went wrong.",
      "Your name could not be updated.",
    ),
  };
}

export async function signInWithOAuth({
  provider,
}: OAuthSignInParams): Promise<OAuthSignInResult> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: getURL("/auth/callback"),
    },
  });

  if (error) {
    return {
      ok: false,
      redirectPath: getErrorRedirect(
        "/signin",
        "OAuth sign in failed.",
        error.message,
      ),
    };
  }

  if (data.url) {
    return {
      ok: true,
      redirectUrl: data.url,
    };
  }

  return {
    ok: false,
    redirectPath: getErrorRedirect(
      "/signin",
      "OAuth sign in failed.",
      "Could not generate OAuth URL.",
    ),
  };
}
