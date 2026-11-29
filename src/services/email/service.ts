import "@tanstack/react-start/server-only";
import { isDemoBillingProviderSelectorEnabled } from "@/config/payments";
import { siteConfig } from "@/config/site.config";

import { TestEmailCaptureRepository } from "@/lib/db/repositories/test-email-capture.repository";
import { createLogger } from "@/lib/logger";
import { getURL } from "@/utils/helpers";

const logger = createLogger("EmailService");

const ONBOARDING_SUBJECT = `Welcome to ${siteConfig.name} - Complete Your Setup`;
const SUBSCRIPTION_WELCOME_SUBJECT = `Your ${siteConfig.name} subscription is active`;
const RESEND_API_URL = "https://api.resend.com/emails";

export type EmailDeliveryMode = "real" | "test_capture" | "mock";

export type SendOnboardingEmailPayload = {
  checkoutSessionId?: string;
  e2eRunId?: string;
  idempotencyKey?: string;
  passwordSetupLink: string;
  to: string;
};

export type SendSubscriptionWelcomeEmailPayload = {
  dashboardLink?: string;
  idempotencyKey?: string;
  to: string;
};

export type EmailServiceResponse = {
  error?: string;
  messageId?: string;
  success: boolean;
};

const VALID_EMAIL_DELIVERY_MODES = new Set<string>([
  "real",
  "test_capture",
  "mock",
]);

const isHostedRuntime = () => process.env.VERCEL === "1" || process.env.NODE_ENV === "production";

export const resolveEmailDeliveryMode = (): EmailDeliveryMode => {
  const configuredMode = process.env.EMAIL_DELIVERY_MODE?.trim();

  if (configuredMode) {
    if (!VALID_EMAIL_DELIVERY_MODES.has(configuredMode)) {
      throw new Error(
        "EMAIL_DELIVERY_MODE must be one of: real, test_capture, mock.",
      );
    }

    return configuredMode as EmailDeliveryMode;
  }

  if (isHostedRuntime()) {
    throw new Error(
      "Hosted deployments require EMAIL_DELIVERY_MODE=real or EMAIL_DELIVERY_MODE=test_capture.",
    );
  }

  return process.env.USE_REAL_EMAIL === "true" ? "real" : "mock";
};

export const validateEmailDeliveryMode = (
  mode = resolveEmailDeliveryMode(),
) => {
  if (isHostedRuntime() && mode === "mock") {
    throw new Error("Hosted deployments cannot use EMAIL_DELIVERY_MODE=mock.");
  }

  if (mode === "real" && !process.env.RESEND_API_KEY) {
    throw new Error(
      "RESEND_API_KEY is required when EMAIL_DELIVERY_MODE=real.",
    );
  }

  if (mode === "real" && !process.env.RESEND_FROM_EMAIL) {
    throw new Error(
      "RESEND_FROM_EMAIL is required when EMAIL_DELIVERY_MODE=real.",
    );
  }

  if (mode === "test_capture" && !process.env.TEST_EMAIL_CAPTURE_TOKEN) {
    throw new Error(
      "EMAIL_DELIVERY_MODE=test_capture requires TEST_EMAIL_CAPTURE_TOKEN.",
    );
  }
};

const coremvpLogo = `
<svg class="brand-mark" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" role="img" aria-label="CoreMVP logo">
  <path d="M11.5 3.25C11.8139 3.25 12.0945 3.4454 12.2034 3.73972C12.7275 5.15595 13.8441 6.27256 15.2603 6.79661C15.5546 6.90552 15.75 7.18617 15.75 7.5C15.75 7.81383 15.5546 8.09448 15.2603 8.20339C13.8441 8.72744 12.7275 9.84405 12.2034 11.2603C12.0945 11.5546 11.8139 11.75 11.5 11.75C11.1862 11.75 10.9056 11.5546 10.7967 11.2603C10.2726 9.84405 9.156 8.72744 7.73977 8.20339C7.44544 8.09448 7.25005 7.81383 7.25005 7.5C7.25005 7.18617 7.44544 6.90552 7.73977 6.79661C9.156 6.27256 10.2726 5.15595 10.7967 3.73972C10.9056 3.4454 11.1862 3.25 11.5 3.25Z" fill="#f97316"/>
  <path fill-rule="evenodd" clip-rule="evenodd" d="M15.75 1.25C16.0639 1.25 16.3445 1.4454 16.4534 1.73972C16.5918 2.11355 16.8865 2.40828 17.2603 2.54661C17.5546 2.65552 17.75 2.93617 17.75 3.25C17.75 3.56383 17.5546 3.84448 17.2603 3.95339C16.8865 4.09172 16.5918 4.38645 16.4534 4.76028C16.3445 5.0546 16.0639 5.25 15.75 5.25C15.4362 5.25 15.1556 5.0546 15.0467 4.76028C14.9083 4.38645 14.6136 4.09172 14.2398 3.95339C13.9454 3.84448 13.75 3.56383 13.75 3.25C13.75 2.93617 13.9454 2.65552 14.2398 2.54661C14.6136 2.40828 14.9083 2.11355 15.0467 1.73972C15.1556 1.4454 15.4362 1.25 15.75 1.25Z" fill="#f97316"/>
  <path d="M8.08808 4.92783L3.94428 3.33406C2.9367 2.94653 1.94669 3.93653 2.33422 4.94411L8.87542 21.9512C9.29501 23.0421 10.8505 23.0068 11.2202 21.8979L13.6396 14.6395L20.8981 12.22C22.007 11.8504 22.0423 10.2948 20.9514 9.87525L17.0699 8.38237C16.8321 8.93986 16.3733 9.39096 15.7809 9.61017C14.7752 9.98229 13.9823 10.7752 13.6102 11.7808C13.2835 12.6638 12.4415 13.25 11.5 13.25C10.5586 13.25 9.71661 12.6638 9.38988 11.7808C9.01776 10.7752 8.22486 9.98229 7.21921 9.61017C6.33623 9.28343 5.75005 8.44149 5.75005 7.5C5.75005 6.55851 6.33623 5.71657 7.21921 5.38983C7.53141 5.27431 7.82311 5.11823 8.08808 4.92783Z" fill="#44403b"/>
</svg>
`.trim();

const renderEmailShell = (content: string) =>
  `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <style>
    body {
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background-color: #fffaf4;
      color: #18181b;
    }

    .container {
      max-width: 600px;
      margin: 0 auto;
      background-color: #ffffff;
    }

    .header {
      padding: 36px 40px 20px;
      text-align: left;
    }

    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: #44403b;
      font-size: 22px;
      font-weight: 600;
      text-decoration: none;
    }

    .brand-mark {
      width: 34px;
      height: 34px;
      flex: 0 0 auto;
    }

    .content {
      padding: 20px 40px 40px;
    }

    h1 {
      margin: 0 0 16px;
      color: #18181b;
      font-size: 24px;
      font-weight: 600;
    }

    p {
      margin: 0 0 16px;
      color: #52525b;
      font-size: 16px;
      line-height: 24px;
    }

    .button {
      display: block;
      width: 100%;
      box-sizing: border-box;
      margin: 8px 0;
      padding: 12px 24px;
      border-radius: 6px;
      background-color: #f97316;
      color: #ffffff !important;
      font-size: 16px;
      font-weight: 500;
      text-align: center;
      text-decoration: none;
    }

    .button-secondary {
      border: 1px solid #e4e4e7;
      background-color: #f4f4f5;
      color: #18181b !important;
    }

    .footer {
      padding: 20px 40px 40px;
      color: #71717a;
      font-size: 14px;
      text-align: center;
    }

    .footer a {
      color: #18181b;
      text-decoration: none;
    }

    @media only screen and (max-width: 600px) {
      .content {
        padding: 20px;
      }

      .header {
        padding: 30px 20px 10px;
      }

      .footer {
        padding: 20px;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <a href="https://coremvp.com" class="brand" aria-label="CoreMVP">
        ${coremvpLogo}
        <span>coremvp</span>
      </a>
    </div>
    <div class="content">
      ${content}
    </div>
    <div class="footer">
      <p>CoreMVP</p>
      <p><a href="mailto:support@coremvp.com">support@coremvp.com</a></p>
      <p>
        <a href="https://coremvp.com">Website</a> |
        <a href="https://coremvp.com/docs">Documentation</a> |
        <a href="https://coremvp.com/support">Support</a>
      </p>
    </div>
  </div>
</body>
</html>
`.trim();

const buildOnboardingHtml = (payload: SendOnboardingEmailPayload) =>
  `
${renderEmailShell(`
  <h1>Welcome to ${escapeEmailHtml(siteConfig.name)}</h1>
  <p>Thank you for your purchase. Your payment has been processed successfully.</p>
  <p>Set your password to finish setup.</p>
  <a href="${payload.passwordSetupLink}" class="button">Set Your Password</a>
`)}
`.trim();

const buildSubscriptionWelcomeHtml = (
  payload: SendSubscriptionWelcomeEmailPayload,
) =>
  `
${renderEmailShell(`
  <h1>Your subscription is active</h1>
  <p>Thanks for subscribing. Your app access is ready.</p>
  <p>Open your dashboard to manage your app access and billing.</p>
  <a href="${payload.dashboardLink ?? getURL("/dashboard")}" class="button">Open Dashboard</a>
`)}
`.trim();

const buildOnboardingText = (payload: SendOnboardingEmailPayload) =>
  `
Welcome to ${siteConfig.name}.

Your payment has been processed successfully.

Set your password:
${payload.passwordSetupLink}
`.trim();

const buildSubscriptionWelcomeText = (
  payload: SendSubscriptionWelcomeEmailPayload,
) =>
  `
Your ${siteConfig.name} subscription is active.

Thanks for subscribing. Your app access is ready.

Open your dashboard to manage your app access and billing:
${payload.dashboardLink ?? getURL("/dashboard")}
`.trim();

export type PurchaseConfirmationPayload = {
  checkoutSessionId: string;
  to: string;
  kind: "lifetime" | "subscription";
  passwordSetupLink?: string;
  e2eRunId?: string;
  idempotencyKey: string;
  deliveryMode: EmailDeliveryMode;
};

const escapeEmailHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        character
      ]!,
  );

export function buildPurchaseConfirmation(
  payload: PurchaseConfirmationPayload,
) {
  const demo = isDemoBillingProviderSelectorEnabled();
  const subject = demo
    ? "Your test purchase is confirmed"
    : `Your ${siteConfig.name} purchase is confirmed`;
  const summary = demo
    ? "Your test purchase is confirmed. No real charge was made."
    : `Your ${payload.kind === "subscription" ? "subscription" : "lifetime purchase"} is confirmed.`;
  const billingLink = getURL("/dashboard/billing");
  const contentLink = getURL("/docs/customization/premium-example");
  const setupText = payload.passwordSetupLink
    ? `Set your password to finish account setup:\n${payload.passwordSetupLink}\n\n`
    : "";
  const text = `${summary}\n\n${setupText}Check your plan and manage billing:\n${billingLink}\n\nOpen the protected example:\n${contentLink}`;
  const html = renderEmailShell(`
    <h1>${escapeEmailHtml(subject)}</h1>
    <p>${escapeEmailHtml(summary)}</p>
    ${payload.passwordSetupLink ? `<p>Set your password to finish account setup.</p><a href="${escapeEmailHtml(payload.passwordSetupLink)}" class="button">Set Your Password</a>` : ""}
    <p>Check your plan and manage billing.</p>
    <a href="${escapeEmailHtml(billingLink)}" class="button">Open Billing</a>
    <p><a href="${escapeEmailHtml(contentLink)}">Open the protected example</a></p>
  `);
  return { subject, text, html };
}

export class EmailService {
  async sendPurchaseConfirmationEmail(
    payload: PurchaseConfirmationPayload,
  ): Promise<EmailServiceResponse> {
    try {
      const mode = payload.deliveryMode;
      validateEmailDeliveryMode(mode);
      const { subject, html, text } = buildPurchaseConfirmation(payload);
      if (mode === "mock")
        return {
          success: true,
          messageId: `mock-${payload.checkoutSessionId}`,
        };
      if (mode === "test_capture") {
        if (!payload.passwordSetupLink || !payload.e2eRunId)
          return {
            success: false,
            error: "Guest capture requires its setup link and run ID.",
          };
        const capture = await TestEmailCaptureRepository.store({
          checkoutSessionId: payload.checkoutSessionId,
          deliveryMode: mode,
          email: payload.to,
          runId: payload.e2eRunId,
          subject,
          html,
          text,
          passwordSetupLink: payload.passwordSetupLink,
        });
        return { success: true, messageId: `capture-${capture.id}` };
      }
      const response = await fetch(RESEND_API_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          "Content-Type": "application/json",
          "Idempotency-Key": payload.idempotencyKey,
        },
        body: JSON.stringify({
          from: process.env.RESEND_FROM_EMAIL,
          to: payload.to,
          subject,
          html,
          text,
        }),
      });
      const body = (await response.json().catch(() => null)) as {
        id?: string;
        message?: string;
      } | null;
      if (!response.ok || !body?.id)
        return {
          success: false,
          error: `Purchase email was not confirmed by provider (${response.status}).`,
        };
      return { success: true, messageId: body.id };
    } catch {
      // Provider payloads and recovery URLs must not enter logs or error strings.
      return { success: false, error: "Purchase email delivery failed." };
    }
  }

  async sendOnboardingEmail(
    payload: SendOnboardingEmailPayload,
  ): Promise<EmailServiceResponse> {
    try {
      const deliveryMode = resolveEmailDeliveryMode();
      validateEmailDeliveryMode(deliveryMode);

      const html = buildOnboardingHtml(payload);
      const text = buildOnboardingText(payload);

      if (deliveryMode === "mock") {
        logger.info("Mock onboarding email suppressed", {
          linkDelivery: "suppressed",
          to: payload.to,
        });

        return {
          messageId: `mock-${Date.now()}`,
          success: true,
        };
      }

      if (deliveryMode === "test_capture") {
        if (!payload.e2eRunId || !payload.checkoutSessionId) {
          return {
            error:
              "test_capture delivery requires e2eRunId and checkoutSessionId.",
            success: false,
          };
        }

        const capture = await TestEmailCaptureRepository.store({
          checkoutSessionId: payload.checkoutSessionId,
          deliveryMode: "test_capture",
          email: payload.to,
          html,
          passwordSetupLink: payload.passwordSetupLink,
          runId: payload.e2eRunId,
          subject: ONBOARDING_SUBJECT,
          text,
        });

        logger.info("Onboarding email captured for hosted E2E", {
          captureId: capture.id,
          runId: payload.e2eRunId,
          to: payload.to,
        });

        return {
          messageId: `capture-${capture.id}`,
          success: true,
        };
      }

      const resendApiKey = process.env.RESEND_API_KEY;
      const fromEmail = process.env.RESEND_FROM_EMAIL;

      if (!resendApiKey || !fromEmail) {
        return {
          error: "Resend email is not configured.",
          success: false,
        };
      }

      const response = await fetch(RESEND_API_URL, {
        body: JSON.stringify({
          from: fromEmail,
          html,
          subject: ONBOARDING_SUBJECT,
          text,
          to: payload.to,
        }),
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
          ...(payload.idempotencyKey
            ? { "Idempotency-Key": payload.idempotencyKey }
            : {}),
        },
        method: "POST",
      });

      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
        id?: string;
      } | null;

      if (!response.ok) {
        return {
          error: body?.error?.message ?? "Failed to send onboarding email.",
          success: false,
        };
      }

      return {
        messageId: body?.id,
        success: true,
      };
    } catch (error) {
      logger.error("Error sending onboarding email", {
        error,
        to: payload.to,
      });

      return {
        error: error instanceof Error ? error.message : "Unknown error",
        success: false,
      };
    }
  }

  async sendSubscriptionWelcomeEmail(
    payload: SendSubscriptionWelcomeEmailPayload,
  ): Promise<EmailServiceResponse> {
    try {
      const deliveryMode = resolveEmailDeliveryMode();
      validateEmailDeliveryMode(deliveryMode);

      if (deliveryMode !== "real") {
        logger.info("Subscription welcome email suppressed", {
          deliveryMode,
          linkDelivery: "suppressed",
          to: payload.to,
        });

        return {
          messageId: `${deliveryMode}-${Date.now()}`,
          success: true,
        };
      }

      const resendApiKey = process.env.RESEND_API_KEY;
      const fromEmail = process.env.RESEND_FROM_EMAIL;

      if (!resendApiKey || !fromEmail) {
        return {
          error: "Resend email is not configured.",
          success: false,
        };
      }

      const response = await fetch(RESEND_API_URL, {
        body: JSON.stringify({
          from: fromEmail,
          html: buildSubscriptionWelcomeHtml(payload),
          subject: SUBSCRIPTION_WELCOME_SUBJECT,
          text: buildSubscriptionWelcomeText(payload),
          to: payload.to,
        }),
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          "Content-Type": "application/json",
          ...(payload.idempotencyKey
            ? { "Idempotency-Key": payload.idempotencyKey }
            : {}),
        },
        method: "POST",
      });

      const body = (await response.json().catch(() => null)) as {
        error?: { message?: string };
        id?: string;
      } | null;

      if (!response.ok) {
        return {
          error:
            body?.error?.message ??
            "Failed to send subscription welcome email.",
          success: false,
        };
      }

      return {
        messageId: body?.id,
        success: true,
      };
    } catch (error) {
      logger.error("Error sending subscription welcome email", {
        error,
        to: payload.to,
      });

      return {
        error: error instanceof Error ? error.message : "Unknown error",
        success: false,
      };
    }
  }
}

export const emailService = new EmailService();
