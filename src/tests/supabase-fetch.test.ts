import { describe, expect, test } from "bun:test";

import { createSupabaseFetch } from "@/lib/supabase/fetch";

describe("Supabase request boundary", () => {
  test("returns a successful auth response", async () => {
    const fetchImpl = async () => new Response("ok");
    const timedFetch = createSupabaseFetch(50, fetchImpl);

    const response = await timedFetch("http://localhost/auth/v1/user");

    expect(await response.text()).toBe("ok");
  });

  test("aborts an auth request that never returns headers", async () => {
    const fetchImpl = (
      _input: Parameters<typeof fetch>[0],
      init?: Parameters<typeof fetch>[1],
    ) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener(
          "abort",
          () => reject(init.signal?.reason),
          { once: true },
        );
      });
    const timedFetch = createSupabaseFetch(10, fetchImpl);

    await expect(
      timedFetch("http://localhost/auth/v1/token"),
    ).rejects.toMatchObject({
      message: "Supabase request timed out.",
      name: "TimeoutError",
    });
  });

  test("does not impose the auth deadline on other Supabase services", async () => {
    const fetchImpl = async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      return new Response("stored");
    };
    const timedFetch = createSupabaseFetch(5, fetchImpl);

    const response = await timedFetch(
      "http://localhost/storage/v1/object/customer-file",
    );

    expect(await response.text()).toBe("stored");
  });
});
