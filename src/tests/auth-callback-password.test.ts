import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";

mock.module('@tanstack/react-start/server-only', () => ({}));

const exchangeCodeForSession = mock(
  async (code: string): Promise<{ error: Error | null }> => {
    void code;
    return { error: null };
  },
);
const providerSignUp = mock(async (params: unknown) => {
  void params;
  return {
    data: { session: null, user: { identities: [{}] } },
    error: null,
  };
});
const createSupabaseServerClient = mock(async () => ({
  auth: {
    exchangeCodeForSession,
    signUp: providerSignUp,
  },
}));

mock.module("@/lib/supabase/server", () => ({
  createSupabaseServerClient,
}));

const ORIGINAL_ENV = { ...process.env };

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = "https://app.example.com";
  createSupabaseServerClient.mockClear();
  exchangeCodeForSession.mockClear();
  exchangeCodeForSession.mockResolvedValue({ error: null });
  providerSignUp.mockClear();
  providerSignUp.mockResolvedValue({
    data: { session: null, user: { identities: [{}] } },
    error: null,
  });
});

afterEach(() => {
  // Keep the environment object shared with Bun's import.meta.env.
  for (const key of Object.keys(process.env)) {
    if (!(key in ORIGINAL_ENV)) delete process.env[key];
  }
  Object.assign(process.env, ORIGINAL_ENV);
});

describe("Supabase Auth callback", () => {
  test("exchanges a code and redirects to the fixed Dashboard destination", async () => {
    const { GET } = await import("@/routes/auth/callback");

    const response = await GET(
      new Request(
        "https://app.example.com/auth/callback?code=single-use-code&next=https://attacker.example",
      ),
    );

    expect(exchangeCodeForSession).toHaveBeenCalledWith("single-use-code");
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "https://app.example.com/dashboard",
    );
  });

  test("preserves legacy fragment recovery by sending a no-query request to the reset page", async () => {
    const { GET } = await import("@/routes/auth/callback");

    const response = await GET(
      new Request("https://app.example.com/auth/callback"),
    );

    expect(createSupabaseServerClient).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe(
      "https://app.example.com/auth/reset-password",
    );
  });

  test("maps provider denial and exchange failure to one generic signal", async () => {
    const { GET } = await import("@/routes/auth/callback");

    const denial = await GET(
      new Request(
        "https://app.example.com/auth/callback?error=access_denied&error_description=Sensitive+provider+detail",
      ),
    );

    exchangeCodeForSession.mockResolvedValueOnce({
      error: new Error("Sensitive exchange detail"),
    });
    const exchangeFailure = await GET(
      new Request("https://app.example.com/auth/callback?code=reused-code"),
    );

    for (const response of [denial, exchangeFailure]) {
      expect(response.headers.get("location")).toBe(
        "https://app.example.com/signin?auth_error=callback",
      );
      expect(response.headers.get("location")).not.toContain("Sensitive");
    }
  });
});

describe("new-password policy", () => {
  test("rejects seven characters before Supabase and accepts eight unchanged", async () => {
    const { signUp } = await import("@/services/auth/service");

    const rejected = await signUp({
      email: "reader@example.com",
      password: "1234567",
    });

    expect(rejected.ok).toBe(false);
    expect(decodeURIComponent(rejected.redirectPath)).toContain(
      "Password must be at least 8 characters.",
    );
    expect(createSupabaseServerClient).not.toHaveBeenCalled();

    const accepted = await signUp({
      email: "reader@example.com",
      password: "12345678",
    });

    expect(accepted.ok).toBe(true);
    expect(providerSignUp.mock.calls.at(-1)?.[0]).toMatchObject({
      password: "12345678",
    });
  });
});
