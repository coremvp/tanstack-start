import pino from "pino";

const isProduction = process.env.NODE_ENV === "production";

export const logger = pino({
  level: isProduction ? "info" : "debug",
  transport: isProduction
    ? undefined
    : {
        target: "pino-pretty",
        options: {
          colorize: true,
        },
      },
  formatters: {
    level(label) {
      return { level: label };
    },
  },

  // Pino's browser build runs on Workers without Node file/worker transports.
  // Preserve the same top-level redaction when that build writes to console.
  browser: {
    asObject: true,
    write(record: object) {
      const safe: Record<string, unknown> = { ...record };
      for (const key of ['password', 'token', 'authorization']) {
        if (key in safe) safe[key] = '[Redacted]';
      }
      console.log(JSON.stringify(safe));
    },
  },

  // Redaction for the Node build.
  redact: ["password", "token", "authorization"],
});

export function createLogger(context: string) {
  const scoped = logger.child({ context });

  return {
    debug: (msg: string, meta?: object) => scoped.debug(meta ?? {}, msg),
    info: (msg: string, meta?: object) => scoped.info(meta ?? {}, msg),
    warn: (msg: string, meta?: object) => scoped.warn(meta ?? {}, msg),
    error: (msg: string, meta?: object) => scoped.error(meta ?? {}, msg),
  };
}
