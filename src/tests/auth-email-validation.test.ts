import { describe, expect, test } from "bun:test";

import { isValidEmail } from "@/services/auth/email";

describe("auth email validation", () => {
  test("accepts modern valid addresses and rejects malformed input", () => {
    expect(isValidEmail("person+dashboard@example.technology")).toBe(true);
    expect(isValidEmail("person@example.com")).toBe(true);
    expect(isValidEmail("not-an-email")).toBe(false);
    expect(isValidEmail("person @example.com")).toBe(false);
  });
});
