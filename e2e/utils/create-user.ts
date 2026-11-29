/**
 * Shared test user configuration
 * All E2E tests should use these functions for consistent credentials
 */

export const TEST_PASSWORD = "Password123.";
export const TEST_DOMAIN = "coremvp.com";

export type TestUser = {
  email: string;
  password: string;
};

export type BillingType = "lifetime" | "subscription";
export type TemplateType = "tanstack";

/**
 * Generate a unique test email with template and billing context
 * Format: {billing}_{template}_{shortId}@{domain}
 * Example: lifetime_tanstack_abc123@coremvp.com
 */
export function generateTestEmail(
  billing: BillingType = "lifetime",
  template: TemplateType = "tanstack",
): string {
  const shortId = Math.random().toString(36).substring(2, 15);
  if (process.env.EMAIL_DELIVERY_MODE === "real") {
    const mailbox = process.env.BILLING_TEST_EMAIL?.trim();
    if (!mailbox || !/^[^@\s]+@[^@\s]+$/.test(mailbox))
      throw new Error(
        "Real billing-email proof requires BILLING_TEST_EMAIL for an inbox you control.",
      );
    const [local, domain] = mailbox.split("@");
    return `${local.split("+")[0]}+${billing}-${template}-${shortId}@${domain}`;
  }
  return `${billing}_${template}_${shortId}@${TEST_DOMAIN}`;
}

/**
 * Create test user data with specified billing and template context
 */
export function createTestUser(
  billing: BillingType = "lifetime",
  template: TemplateType = "tanstack",
): TestUser {
  return {
    email: generateTestEmail(billing, template),
    password: TEST_PASSWORD,
  };
}
