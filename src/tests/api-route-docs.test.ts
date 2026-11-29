import { describe, expect, test } from "bun:test";
import { readFile } from "node:fs/promises";
import { Hono } from "hono";
import { z } from "zod";

import { validateJson } from "@/api/validation";
import { signUpSchema } from "@/services/auth/schemas";

describe("documented API route example", () => {
  test("the endpoint FAQ directs customers to the canonical validated recipe", async () => {
    const page = await readFile("src/content/docs/reference/faq.mdx", "utf8");
    const answer = page
      .split('title="How do I add a new API endpoint?"')[1]
      .split("</Accordion>")[0];
    expect(answer).toContain("/docs/reference/api-routes#request-validation");
    expect(answer).not.toContain("```typescript");
  });

  for (const example of [
    {
      name: "signup",
      page: "features/authentication.mdx",
      title: "src/api/routes/auth.ts",
      exportName: "authRoutes",
      path: "/sign-up",
      serviceName: "signUp",
      imports: [
        'import { Hono } from "hono";',
        'import { validateJson } from "@/api/validation";',
        'import { signUpSchema } from "@/services/auth/schemas";',
        'import { signUp } from "@/services/auth";',
      ],
      wrongShape: { email: "user@example.com", password: 42 },
      valid: {
        email: "  user@example.com  ",
        password: "  unchanged password  ",
        ignored: true,
      },
      expectedArgs: [
        { email: "user@example.com", password: "  unchanged password  " },
      ],
    },
  ]) {
    test(`the documented ${example.name} route validates before its service`, async () => {
      const page = await readFile(`src/content/docs/${example.page}`, "utf8");
      const marker = `\`\`\`typescript title="${example.title}"\n`;
      let source = page.split(marker)[1].split("\n```")[0];
      for (const statement of example.imports) {
        expect(source).toContain(statement);
        source = source.replace(statement, "");
      }
      source = source.replace(
        `export const ${example.exportName}`,
        `const ${example.exportName}`,
      );
      const calls: unknown[][] = [];
      const service = async (...args: unknown[]) => {
        calls.push(args);
        return { ok: true };
      };
      const compiled = new Bun.Transpiler({ loader: "ts" }).transformSync(
        source,
      );
      const routes: Hono = new Function(
        "Hono",
        "z",
        "validateJson",
        "signUpSchema",
        example.serviceName,
        `${compiled}\nreturn ${example.exportName};`,
      )(Hono, z, validateJson, signUpSchema, service);
      for (const body of ["{", JSON.stringify(example.wrongShape)]) {
        const response = await routes.request(example.path, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body,
        });
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({
          ok: false,
          error: "invalid_request",
          message: "Invalid request.",
        });
        expect(calls).toHaveLength(0);
      }
      const response = await routes.request(example.path, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(example.valid),
      });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ ok: true });
      expect(calls).toEqual([example.expectedArgs]);
    });
  }

  test("validates the copyable recipe before calling its service", async () => {
    const page = await readFile(
      "src/content/docs/reference/api-routes.mdx",
      "utf8",
    );
    const examples = [
      ...page.matchAll(
        /```typescript title="src\/api\/routes\/example\.ts"\n([\s\S]*?)\n```/g,
      ),
    ];
    expect(examples[0]).toBeDefined();
    expect(page.split("## Adding New Routes")[1]).toContain(
      "(#request-validation)",
    );

    // Execute the documentation itself, with only its service dependency controlled.
    // Imported production Hono, Zod, and validateJson retain the real request seam.
    const source = examples[0][1]
      .replace(/import \{ Hono \} from ["']hono["'];/, "")
      .replace(/import \{ z \} from ["']zod["'];/, "")
      .replace(/import \{ validateJson \} from ["']@\/api\/validation["'];/, "")
      .replace(/import \{ processData \} from ["']@\/services\/example\/service["'];/, "")
      .replace("export const exampleRoutes", "const exampleRoutes");
    const compiled = new Bun.Transpiler({ loader: "ts" }).transformSync(source);
    const calls: unknown[] = [];
    const processData = async (input: { name: string }) => {
      calls.push(input);
      return { ok: true, name: input.name };
    };
    const routes: Hono = new Function(
      "Hono",
      "z",
      "validateJson",
      "processData",
      `${compiled}\nreturn exampleRoutes;`,
    )(Hono, z, validateJson, processData);

    for (const body of ["{", JSON.stringify({ name: 42 })]) {
      const response = await routes.request("/", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
      });
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({
        ok: false,
        error: "invalid_request",
        message: "Invalid request.",
      });
      expect(calls).toHaveLength(0);
    }

    const response = await routes.request("/", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: "  Example workspace  ",
        ignored: "not input",
      }),
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      ok: true,
      name: "Example workspace",
    });
    expect(calls).toEqual([{ name: "Example workspace" }]);
  });
});
