import { createMiddleware } from "hono/factory";

import { getBaseUrl } from "@/lib/env";
import { createLogger } from "@/lib/logger";

const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
const jsonMethods = new Set(["PATCH", "POST", "PUT"]);

const headerOrigin = (value: string | null) => {
  if (!value) return null;

  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

export function createSameOriginJsonMutationGuard({
  errorCode,
  errorMessage,
  loggerName,
  resourceType,
}: {
  errorCode: string;
  errorMessage: string;
  loggerName: string;
  resourceType: string;
}) {
  const logger = createLogger(loggerName);

  return createMiddleware(async (c, next) => {
    const request = c.req.raw;
    const reject = (reason: string) => {
      logger.warn("Mutation security event", {
        action: "mutation_origin_denied",
        method: request.method,
        outcome: "denied",
        reason,
        resourceType,
      });

      return Response.json(
        { error: errorCode, message: errorMessage, ok: false },
        { status: 403 },
      );
    };

    if (safeMethods.has(request.method.toUpperCase())) {
      await next();
      return;
    }

    if (jsonMethods.has(request.method.toUpperCase())) {
      const mediaType = request.headers
        .get("content-type")
        ?.split(";", 1)[0]
        ?.trim()
        .toLowerCase();

      if (mediaType !== "application/json") return reject("invalid_media_type");
    }

    if (request.headers.get("sec-fetch-site")?.toLowerCase() === "cross-site") {
      return reject("cross_site_fetch");
    }

    const expectedOrigin = new URL(getBaseUrl()).origin;
    const origin = headerOrigin(request.headers.get("origin"));

    if (origin) {
      if (origin !== expectedOrigin) return reject("origin_mismatch");
      await next();
      return;
    }

    const refererOrigin = headerOrigin(request.headers.get("referer"));

    if (!refererOrigin || refererOrigin !== expectedOrigin) {
      return reject("missing_or_invalid_origin");
    }

    await next();
  });
}
