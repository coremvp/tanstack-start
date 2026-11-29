import { z } from "zod";
import { validateJson } from "@/api/validation";
import { Hono } from "hono";
import { createSameOriginJsonMutationGuard } from "@/api/middleware/same-origin-json";

import { checkoutWithStripe } from "@/services/billing";
import { checkoutSubscription } from "@/services/billing/checkout";
import { createOwnedBillingPortal } from "@/services/billing/portal";
import {
  checkoutLifetime,
  isStripeCheckoutAllowed,
} from "@/services/billing/checkout";

const checkoutSchema = z.union([
  z.strictObject({
    tierId: z.enum(["tier-starter", "tier-pro", "tier-business"]),
    billingPeriod: z.enum(["monthly", "yearly"]),
    provider: z.enum(["stripe", "polar"]).optional(),
    e2eRunId: z
      .string()
      .max(128)
      .regex(/^[A-Za-z0-9_.:-]+$/)
      .optional(),
  }),
  z.strictObject({
    priceId: z.string().regex(/^price_[A-Za-z0-9_]+$/),
    redirectPath: z.string().optional(),
    e2eRunId: z.string().optional(),
  }),
  z.strictObject({
    tierId: z.enum(["tier-individual", "tier-enterprise"]),
    provider: z.enum(["stripe", "polar"]).optional(),
    e2eRunId: z
      .string()
      .max(128)
      .regex(/^[A-Za-z0-9_.:-]+$/)
      .optional(),
  }),
]);
const portalSchema = z.strictObject({
  target: z
    .string()
    .min(1)
    .max(256)
    .regex(
      /^(stripe:customer|stripe:subscription:[A-Za-z0-9_]+|polar:(subscription|lifetime):[A-Fa-f0-9-]+)$/,
    )
    .optional(),
  currentPath: z.string().optional(),
});

export const billingRoutes = new Hono();

billingRoutes.use(
  "/checkout",
  createSameOriginJsonMutationGuard({
    errorCode: "checkout_denied",
    errorMessage: "Checkout request denied.",
    loggerName: "BillingRoutes",
    resourceType: "checkout",
  }),
);

billingRoutes.post("/checkout", validateJson(checkoutSchema), async (c) => {
  const input = c.req.valid("json");
  c.header("Cache-Control", "private, no-store");
  if ("billingPeriod" in input) {
    const result = await checkoutSubscription(
      input.tierId,
      input.billingPeriod,
      input.e2eRunId,
      input.provider,
    );
    return c.json(result, result.errorRedirect ? 400 : 200);
  }
  if ("tierId" in input) {
    const result = await checkoutLifetime(
      input.tierId,
      input.e2eRunId,
      input.provider,
    );
    return c.json(result, result.errorRedirect ? 400 : 200);
  }
  const { priceId, redirectPath, e2eRunId } = input;
  if (!isStripeCheckoutAllowed(priceId))
    return c.json({ error: "checkout_unavailable" }, 400);
  const result = await checkoutWithStripe(priceId, redirectPath ?? "/account", {
    e2eRunId,
  });

  return c.json(result, result.errorRedirect ? 400 : 200);
});

billingRoutes.use(
  "/portal",
  createSameOriginJsonMutationGuard({
    errorCode: "portal_denied",
    errorMessage: "Billing request denied.",
    loggerName: "BillingRoutes",
    resourceType: "billing_portal",
  }),
);
billingRoutes.post("/portal", validateJson(portalSchema), async (c) => {
  const { target } = c.req.valid("json");
  c.header("Cache-Control", "private, no-store");
  const result = await createOwnedBillingPortal(target);

  return c.json(result, result.url ? 200 : 400);
});
