import type { Context, Env, MiddlewareHandler } from "hono";
import { validator } from "hono/validator";
import { z } from "zod";

const invalidRequest = (c: Context) =>
  c.json(
    { ok: false, error: "invalid_request", message: "Invalid request." },
    400,
    { "Cache-Control": "private, no-store", Vary: "Cookie" },
  );

// Validate input here only; let service errors propagate.
export const validateJson =
  <S extends z.ZodType<object>>(
    schema: S,
  ): MiddlewareHandler<
    Env,
    string,
    { in: { json: z.input<S> }; out: { json: z.output<S> } }
  > =>
  async (c, next) => {
    if (
      !/^application\/(?:[\w.+-]+\+)?json(?:\s*;|$)/i.test(
        c.req.header("content-type") ?? "",
      )
    ) {
      return invalidRequest(c);
    }
    let value: unknown;
    try {
      value = await c.req.json();
    } catch {
      return invalidRequest(c);
    }
    const result = schema.safeParse(value);
    if (!result.success) return invalidRequest(c);
    c.req.addValidatedData("json", result.data);
    await next();
  };

export const validateParam = <S extends z.ZodType>(schema: S) =>
  validator("param", (value, c) => {
    const result = schema.safeParse(value);
    return result.success ? result.data : invalidRequest(c);
  });

export const validateQuery = <S extends z.ZodType>(schema: S) =>
  validator("query", (value, c) => {
    const result = schema.safeParse(value);
    return result.success ? result.data : invalidRequest(c);
  });
