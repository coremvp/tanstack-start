import { createFromSource } from "fumadocs-core/search/server";
import { Hono } from "hono";
import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";

import { getPaymentProvider, getPolarEnvironment } from "@/config/payments";
import { getStripeCatalogMode } from "@/config/stripe-catalog";
import { isPageGated } from "@/lib/gating";
import { TestEmailCaptureRepository } from "@/lib/db/repositories/test-email-capture.repository";
import { omitGatedSearchResults } from "@/lib/search-gating";
import { source } from "@/lib/source";
import { resolveStripeSecretKey } from "@/utils/stripe/credentials";

import { authRoutes } from "./routes/auth";
import { billingRoutes } from "./routes/billing";
import { fileRoutes } from "./routes/files";
import { organizationRoutes } from "./routes/organizations";
import { projectRoutes } from "./routes/projects";
import { userRoutes } from "./routes/user";
import { webhookRoutes } from "./routes/webhooks";

const search = createFromSource(source, {
  language: "english",
});

const gatedPageUrls = new Set(
  source
    .getPages()
    .filter((page) => isPageGated(page.slugs))
    .map((page) => page.url),
);

const captureEnabled = () =>
  process.env.EMAIL_DELIVERY_MODE === "test_capture" &&
  Boolean(process.env.TEST_EMAIL_CAPTURE_TOKEN);

const expectedCaptureToken = () => process.env.TEST_EMAIL_CAPTURE_TOKEN ?? "";

const providedCaptureToken = (request: Request) => {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  return match?.[1] ?? "";
};

export const apiApp = new Hono().basePath("/api");

apiApp.route("/auth", authRoutes);
apiApp.route("/billing", billingRoutes);
apiApp.route("/files", fileRoutes);
apiApp.route("/", organizationRoutes);
apiApp.route("/", projectRoutes);
apiApp.route("/user", userRoutes);
apiApp.route("/webhooks", webhookRoutes);

// Uses the same mode and key checks as checkout, so a test answer means
// checkout really uses test billing.
function billingMode(): "test" | "live" | "unknown" {
  try {
    if (getPaymentProvider() === "polar") {
      return getPolarEnvironment() === "sandbox" ? "test" : "live";
    }
    const mode = getStripeCatalogMode();
    resolveStripeSecretKey(mode, process.env.STRIPE_SECRET_KEY, process.env.STRIPE_SECRET_KEY_LIVE);
    return mode;
  } catch {
    return "unknown";
  }
}

// The local CLI matches checkoutId to reject a dev server started from another
// checkout. Production builds never expose it.
function localCheckoutId(): string | undefined {
  if (process.env.NODE_ENV === "production") return undefined;
  return createHash("sha256")
    .update(realpathSync(process.cwd()))
    .digest("hex")
    .slice(0, 16);
}

apiApp.get("/health", (c) => {
  const checkoutId = localCheckoutId();

  return c.json({
    ...(checkoutId ? { checkoutId } : {}),
    billing: billingMode(),
    runtimeContract: "coremvp-tanstack-start-local-e2e-v1",
    status: "ok",
    template: "coremvp-tanstack-start",
    timestamp: new Date().toISOString(),
  });
});

apiApp.get("/search", async (c) => {
  const response = await search.GET(c.req.raw);

  if (!response.ok) {
    return response;
  }

  const results: unknown = await response.json();
  return Response.json(omitGatedSearchResults(results, gatedPageUrls), {
    status: response.status,
  });
});

apiApp.get("/testing/email-captures/onboarding", async (c) => {
  if (!captureEnabled()) {
    return c.json(
      { message: "Test email capture is disabled", ok: false },
      404,
    );
  }

  if (providedCaptureToken(c.req.raw) !== expectedCaptureToken()) {
    return c.json({ message: "Unauthorized", ok: false }, 401);
  }

  const url = new URL(c.req.url);
  const email = url.searchParams.get("email")?.trim();
  const runId = url.searchParams.get("e2eRunId")?.trim();

  if (!email || !runId) {
    return c.json(
      {
        message: "email and e2eRunId query parameters are required",
        ok: false,
      },
      400,
    );
  }

  const capture = await TestEmailCaptureRepository.findLatestUnexpired({
    email,
    runId,
  });

  if (!capture) {
    return c.json({ message: "Capture not found", ok: false }, 404);
  }

  return c.json({
    data: {
      checkoutSessionId: capture.checkoutSessionId,
      createdAt: capture.createdAt,
      deliveryMode: capture.deliveryMode,
      email: capture.email,
      expiresAt: capture.expiresAt,
      passwordSetupLink: capture.passwordSetupLink,
      runId: capture.runId,
    },
    ok: true,
  });
});
