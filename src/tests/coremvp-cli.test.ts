import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import {
  chmod,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { join } from "node:path";

const templateDir = process.cwd();

const run = async (args: string[], env: Record<string, string> = {}) => {
  const child = Bun.spawn(["./coremvp", ...args], {
    cwd: templateDir,
    env: { PATH: process.env.PATH ?? "", ...env },
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);

  return { stdout, stderr, exitCode };
};

const runHostedSmoke = async (args: string[]) => {
  const child = Bun.spawn(["./scripts/deploy/hosted-smoke.sh", ...args], {
    cwd: templateDir,
    env: { PATH: process.env.PATH ?? "" },
    stdout: "pipe",
    stderr: "pipe",
  });

  const [stdout, stderr, exitCode] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ]);

  return { stdout, stderr, exitCode };
};

const runHostedSmokeWithDeadline = async (
  args: string[],
  deadlineMs: number,
) => {
  const child = Bun.spawn(["./scripts/deploy/hosted-smoke.sh", ...args], {
    cwd: templateDir,
    env: { PATH: process.env.PATH ?? "" },
    stdout: "pipe",
    stderr: "pipe",
  });
  const stdoutPromise = new Response(child.stdout).text();
  const stderrPromise = new Response(child.stderr).text();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    child.kill();
  }, deadlineMs);
  const exitCode = await child.exited;
  clearTimeout(timeout);
  const [stdout, stderr] = await Promise.all([stdoutPromise, stderrPromise]);

  return { stdout, stderr, exitCode, timedOut };
};

describe("template CLI ownership boundary", () => {
  test("current Supabase key contract stays aligned across runtime and proof surfaces", async () => {
    const contractFiles = [
      ".env.example",
      "coremvp",
      "scripts/deploy/env-list.sh",
      "src/lib/supabase/client.ts",
      "src/lib/supabase/server.ts",
      "src/lib/supabase/admin.ts",
      "src/lib/supabase/middleware.ts",
      "e2e/utils/local-fixtures.ts",
      "e2e/utils/prod.ts",
    ];
    const sources = await Promise.all(
      contractFiles.map((path) => readFile(path, "utf8")),
    );
    const contract = sources.join("\n");

    expect(contract).toContain("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
    expect(contract).toContain("SUPABASE_SECRET_KEY");
    expect(contract).not.toContain("NEXT_PUBLIC_SUPABASE_ANON_KEY");
    expect(contract).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
  });

  test("help exposes only retained template-owned commands", async () => {
    const result = await run(["help"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).not.toContain("db verify");
    expect(result.stdout).toContain("prod e2e smoke <url>");
    expect(result.stdout).toContain("e2e organizations");
    expect(result.stdout).not.toContain("e2e local");
    expect(result.stdout).not.toContain("e2e prod");
    expect(result.stdout).not.toContain("billing:hosted");
    expect(result.stdout).not.toContain("connect supabase");
    expect(result.stdout).not.toContain("connect vercel");
    expect(result.stdout).not.toContain("deploy vercel");
    expect(result.stdout).not.toContain("stripe:listen");
  });

  test("production smoke preserves its help flag", async () => {
    const result = await run(["prod", "e2e", "smoke", "--help"]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("CoreMVP Production Smoke");
    expect(result.stdout).toContain(
      "./coremvp prod e2e smoke <production-url>",
    );
  });

  for (const args of [
    ["connect", "supabase"],
    ["connect", "vercel"],
    ["deploy", "supabase"],
    ["deploy", "vercel"],
    ["stripe:listen"],
    ["stripe"],
  ]) {
    test(`removed route fails closed: ${args.join(" ")}`, async () => {
      const result = await run(args);

      expect(result.exitCode).not.toBe(0);
      expect(result.stderr).toContain(`Unknown command: ${args[0]}`);
    });
  }

  test("removed E2E target forms and unknown flags fail before Playwright", async () => {
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "e2e-rejection-"));
    const fakeBin = join(scratch, "bin");
    const marker = join(scratch, "playwright-invoked.txt");
    await mkdir(fakeBin);
    const fakeBunx = join(fakeBin, "bunx");
    await writeFile(
      fakeBunx,
      `#!/bin/sh
printf '%s\n' "$*" > "$FAKE_PLAYWRIGHT_MARKER"
exit 0
`,
    );
    await chmod(fakeBunx, 0o755);

    try {
      for (const args of [
        ["e2e", "local", "auth"],
        ["e2e", "prod", "auth"],
        ["e2e", "production", "auth"],
        ["e2e", "billing:hosted"],
        ["e2e", "billing:hosted-lifetime"],
        ["e2e", "billing:hosted-subscription"],
        ["e2e", "auth", "--unknown"],
      ]) {
        const result = await run(args, {
          PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
          FAKE_PLAYWRIGHT_MARKER: marker,
        });

        expect(result.exitCode).not.toBe(0);
        expect(await Bun.file(marker).exists()).toBe(false);
      }
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  for (const suite of ["auth", "auth:signin", "signin"]) {
    for (const playwrightExit of [0, 17]) {
      test(`${suite} selects hydration assertions and preserves Playwright exit ${playwrightExit}`, async () => {
        const scratchRoot = join(templateDir, "tmp/tests");
        await mkdir(scratchRoot, { recursive: true });
        const scratch = await mkdtemp(join(scratchRoot, "auth-selection-"));
        const fakeBin = join(scratch, "bin");
        const marker = join(scratch, "playwright-args.txt");
        await Promise.all([
          mkdir(fakeBin),
          mkdir(join(scratch, "node_modules")),
          mkdir(join(scratch, "browser")),
          mkdir(join(scratch, "tmp/tests"), { recursive: true }),
        ]);
        await writeFile(join(scratch, "coremvp"), await readFile("coremvp"));
        await chmod(join(scratch, "coremvp"), 0o755);
        // Only synthetic settings enter this isolated CLI fixture.
        await writeFile(join(scratch, ".env.example"), "");
        const stubs = {
          bun: "#!/bin/sh\nexit 93\n",
          bunx: `#!/bin/sh
case "$*" in
  'supabase status'*)
    printf '%s\\n' 'Project URL: http://127.0.0.1:54321' 'Publishable: fixture-public' 'Secret: fixture-secret' 'DB URL: postgres://fixture'
    ;;
  '--no-install playwright install --dry-run chromium')
    printf 'Install location: %s\\n' "$FAKE_BROWSER_PATH"
    ;;
  '--no-install playwright test '*)
    printf '%s\\n' "$@" > "$FAKE_PLAYWRIGHT_MARKER"
    exit "$FAKE_PLAYWRIGHT_EXIT"
    ;;
  *) exit 94 ;;
esac
`,
          curl: "#!/bin/sh\nprintf '%s' \"$FAKE_HEALTH\"\n",
        };
        for (const [name, source] of Object.entries(stubs)) {
          await writeFile(join(fakeBin, name), source);
          await chmod(join(fakeBin, name), 0o755);
        }
        try {
          const child = Bun.spawn(["./coremvp", "e2e", suite], {
            cwd: scratch,
            env: {
              PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
              TMPDIR: scratch,
              FAKE_BROWSER_PATH: join(scratch, "browser"),
              FAKE_PLAYWRIGHT_MARKER: marker,
              FAKE_PLAYWRIGHT_EXIT: String(playwrightExit),
              FAKE_HEALTH: JSON.stringify({
                runtimeContract: "coremvp-tanstack-start-local-e2e-v1",
                checkoutId: createHash("sha256")
                  .update(scratch)
                  .digest("hex")
                  .slice(0, 16),
              }),
            },
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
          });
          const [stdout, stderr, exitCode] = await Promise.all([
            new Response(child.stdout).text(),
            new Response(child.stderr).text(),
            child.exited,
          ]);
          expect({ stdout, stderr, exitCode }).toMatchObject({
            exitCode: playwrightExit,
          });
          const specs = (await readFile(marker, "utf8"))
            .trim()
            .split("\n")
            .filter((arg) => arg.endsWith(".spec.ts"));
          expect(specs).toEqual(
            suite === "auth"
              ? [
                  "tests/auth/signup.spec.ts",
                  "tests/auth/signin.spec.ts",
                  "tests/auth/hydration.spec.ts",
                  "tests/auth/recovery-compatibility.spec.ts",
                  "tests/auth/signout.spec.ts",
                ]
              : ["tests/auth/signin.spec.ts", "tests/auth/hydration.spec.ts"],
          );
        } finally {
          await rm(scratch, { recursive: true, force: true });
        }
      });
    }
  }

  test("production smoke rejects invalid targets and extra arguments before curl", async () => {
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "prod-smoke-rejection-"));
    const fakeBin = join(scratch, "bin");
    const marker = join(scratch, "curl-invoked.txt");
    await mkdir(fakeBin);
    const fakeCurl = join(fakeBin, "curl");
    await writeFile(
      fakeCurl,
      `#!/bin/sh
printf '%s\n' "$*" > "$FAKE_CURL_MARKER"
exit 0
`,
    );
    await chmod(fakeCurl, 0o755);

    try {
      for (const args of [
        ["prod", "e2e", "smoke"],
        ["prod", "e2e", "smoke", "ftp://production.example.com"],
        ["prod", "e2e", "smoke", "http://production.example.com"],
        ["prod", "e2e", "smoke", "https://localhost"],
        ["prod", "e2e", "smoke", "https://127.0.0.1"],
        ["prod", "e2e", "smoke", "https://production.example.com", "extra"],
      ]) {
        const result = await run(args, {
          PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
          FAKE_CURL_MARKER: marker,
        });

        expect(result.exitCode).not.toBe(0);
        expect(await Bun.file(marker).exists()).toBe(false);
      }
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  test("production smoke reaches the bounded liveness helper for an HTTPS target", async () => {
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "prod-smoke-route-"));
    const fakeBin = join(scratch, "bin");
    const marker = join(scratch, "curl-invocations.txt");
    await mkdir(fakeBin);
    const fakeCurl = join(fakeBin, "curl");
    await writeFile(
      fakeCurl,
      `#!/bin/sh
printf '%s\n' "$*" >> "$FAKE_CURL_MARKER"
printf '200'
`,
    );
    await chmod(fakeCurl, 0o755);

    try {
      const result = await run(
        ["prod", "e2e", "smoke", "https://production.example.com"],
        {
          PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
          FAKE_CURL_MARKER: marker,
        },
      );
      const invocations = await readFile(marker, "utf8");

      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain("Production app is reachable");
      expect(result.stdout).toContain("liveness only");
      expect(invocations).toContain(
        "https://production.example.com/api/health",
      );
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  test("removed database verifier has no command or implementation", async () => {
    const result = await run(["db", "verify"]);
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain("Unknown command: db");
    for (const path of [
      "scripts/deploy/db-verify.sh",
      "scripts/deploy/postgres-verify.mjs",
    ]) {
      expect(await Bun.file(path).exists()).toBe(false);
    }
  });

  test("removed provider scripts and provider-link artifacts have no dispatch owner", async () => {
    const [cli, envList] = await Promise.all([
      readFile("coremvp", "utf8"),
      readFile("scripts/deploy/env-list.sh", "utf8"),
    ]);

    expect(cli).not.toMatch(/supabase-(init|status|auth-config|verify)\.sh/);
    expect(cli).not.toMatch(/vercel-(connect|status|deploy|verify)\.sh/);
    expect(envList).not.toContain("supabase/.temp/project-ref");
    expect(envList).not.toContain("supabase/.temp/linked-project.json");
    expect(envList).not.toContain(".vercel/project.json");

    for (const path of [
      "scripts/deploy/supabase-init.sh",
      "scripts/deploy/supabase-status.sh",
      "scripts/deploy/supabase-auth-config.sh",
      "scripts/deploy/supabase-verify.sh",
      "scripts/deploy/vercel-connect.sh",
      "scripts/deploy/vercel-status.sh",
      "scripts/deploy/vercel-deploy.sh",
      "scripts/deploy/vercel-verify.sh",
    ]) {
      expect(await Bun.file(path).exists()).toBe(false);
    }
  });

  test("customer and instruction surfaces contain no removed CoreMVP provider commands", async () => {
    const customerDocs = await Array.fromAsync(
      new Bun.Glob("src/content/docs/**/*.mdx").scan("."),
    );
    const instructionDocs = await Array.fromAsync(
      new Bun.Glob(".agents/**/*.md").scan("."),
    );
    const files = [
      "AGENTS.md",
      "README.md",
      "e2e/README.md",
      "package.json",
      ".env.example",
      "supabase/README.md",
      "supabase/stripe/README.md",
      "src/components/landing/features-section.tsx",
      "src/components/landing/technical-proof-section.tsx",
      ...customerDocs,
      ...instructionDocs,
    ];
    const source = (
      await Promise.all(files.map((path) => readFile(path, "utf8")))
    ).join("\n");

    expect(source).not.toMatch(
      /\.\/coremvp (?:connect|deploy|stripe(?::listen)?)(?:\s|`)/,
    );
    expect(source).not.toMatch(
      /scripts\/deploy\/(?:supabase-(?:init|status|auth-config|verify)|vercel-(?:connect|status|deploy|verify))\.sh/,
    );
    expect(source).not.toMatch(
      /\.\/coremvp e2e (?:local|prod|production)(?:\s|`)/,
    );
    expect(source).not.toMatch(/\.\/coremvp e2e billing:hosted/);
    expect(source).not.toContain("./coremvp db verify");

    const packageJson = JSON.parse(await readFile("package.json", "utf8"));
    expect(packageJson.scripts["stripe:listen"]).toBeUndefined();
  });

  test("customer hosted proof actions name the exact target and local prerequisites", async () => {
    const files = [
      "src/content/docs/customization/gating.mdx",
    ];
    const sources = await Promise.all(
      files.map((path) => readFile(path, "utf8")),
    );
    const actionLines = sources.flatMap((source) =>
      source
        .split("\n")
        .filter((line) =>
          /\.\/coremvp prod e2e (?:auth|billing:(?:lifetime|subscription))/.test(
            line,
          ),
        ),
    );

    expect(actionLines.length).toBeGreaterThan(0);
    expect(sources.join("\n")).not.toMatch(
      /(?:TEST_BASE_URL|PROD_E2E_AUTH_MODE)=[^\n]*\.\/coremvp prod/,
    );
    expect(actionLines.join("\n")).not.toMatch(
      /PROD_E2E_AUTH_MODE=signup\s+\.\/coremvp prod e2e billing:lifetime/,
    );

    for (const source of sources) {
      expect(source).toMatch(
        /export `?TEST_BASE_URL=https:\/\/<project-name>\.vercel\.app/,
      );
      expect(source).toContain("NEXT_PUBLIC_SUPABASE_URL");
      expect(source).toContain("SUPABASE_SECRET_KEY");
      expect(source).toContain("TEST_EMAIL_CAPTURE_TOKEN");
    }

  });

  test("production proof rejects Vercel redaction placeholders before Playwright", async () => {
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "redacted-prod-env-"));
    const fakeBin = join(scratch, "bin");
    const fakeE2e = join(scratch, "e2e");
    const marker = join(scratch, "playwright-invoked.txt");
    await Promise.all([mkdir(fakeBin), mkdir(fakeE2e)]);

    const fakeBunx = join(fakeBin, "bunx");
    await writeFile(
      fakeBunx,
      `#!/bin/sh
printf '%s\n' "$*" > "$FAKE_PLAYWRIGHT_MARKER"
exit 0
`,
    );
    await chmod(fakeBunx, 0o755);

    const fakeCurl = join(fakeBin, "curl");
    await writeFile(fakeCurl, "#!/bin/sh\nprintf '{\"billing\":\"test\"}\n'\n");
    await chmod(fakeCurl, 0o755);

    try {
      for (const testCase of [
        {
          args: ["prod", "e2e", "auth"],
          env: {
            PROD_E2E_AUTH_MODE: "signup",
            NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co",
            SUPABASE_SECRET_KEY: "[SENSITIVE]",
          },
          key: "SUPABASE_SECRET_KEY",
        },
        {
          args: ["prod", "e2e", "billing:lifetime"],
          env: { TEST_EMAIL_CAPTURE_TOKEN: "[SENSITIVE]" },
          key: "TEST_EMAIL_CAPTURE_TOKEN",
        },
      ] as Array<{
        args: string[];
        env: Record<string, string>;
        key: string;
      }>) {
        const result = await run(testCase.args, {
          PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
          COREMVP_E2E_DIR: fakeE2e,
          TEST_BASE_URL: "https://production.example.com",
          FAKE_PLAYWRIGHT_MARKER: marker,
          ...testCase.env,
        });

        expect(result.exitCode).not.toBe(0);
        expect(result.stderr).toContain(testCase.key);
        expect(result.stderr).toContain("[SENSITIVE] placeholder");
        expect(result.stderr).toContain("do not append a duplicate assignment");
        expect(await Bun.file(marker).exists()).toBe(false);
      }
    } finally {
      await rm(scratch, { recursive: true, force: true });
    }
  });

  test("hosted lifetime command reaches the guest suite without auth credentials", async () => {
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "guest-lifetime-cli-"));
    const fakeBin = join(scratch, "bin");
    const fakeE2e = join(scratch, "e2e");
    const browserDir = join(scratch, "browser");
    const invocationFile = join(scratch, "invocation.txt");
    const onboardingFile = join(scratch, "onboarding.txt");
    const curlConfigFile = join(scratch, "curl-config.txt");
    await Promise.all([
      mkdir(fakeBin),
      mkdir(join(fakeE2e, "node_modules"), { recursive: true }),
      mkdir(browserDir),
      writeFile(
        onboardingFile,
        "controlled customer-visible onboarding link\n",
      ),
    ]);
    const fakeBunx = join(fakeBin, "bunx");
    await writeFile(
      fakeBunx,
      `#!/bin/sh
if [ "$1" = "--no-install" ]; then shift; fi
if [ "$1 $2 $3 $4" = "playwright install --dry-run chromium" ]; then
  printf 'Install location: %s\\n' "$FAKE_BROWSER_DIR"
  exit 0
fi
printf 'args=%s\\nemail=%s\\npassword=%s\\nauth=%s\\n' "$*" "$PROD_E2E_EMAIL" "$PROD_E2E_PASSWORD" "$PROD_E2E_AUTH_MODE" > "$FAKE_INVOCATION_FILE"
`,
    );
    await chmod(fakeBunx, 0o755);
    const fakeCurl = join(fakeBin, "curl");
    await writeFile(
      fakeCurl,
      `#!/bin/sh
if [ "$1" = "-fsS" ] && [ "$2" = "--config" ] && [ "$3" = "-" ]; then
  cat > "$FAKE_CURL_CONFIG_FILE"
fi
printf '{"billing":"test"}\n'
exit 0
`,
    );
    await chmod(fakeCurl, 0o755);

    const bypassSecret = "controlled-bypass-secret";

    let outputDir = "";
    try {
      const result = await run(["prod", "e2e", "billing:lifetime"], {
        PATH: `${fakeBin}:${process.env.PATH ?? ""}`,
        COREMVP_E2E_DIR: fakeE2e,
        TEST_BASE_URL: "https://production.example.com",
        COREMVP_ONBOARDING_LINK_SOURCE: "customer_email_file",
        COREMVP_CUSTOMER_ONBOARDING_LINK_FILE: onboardingFile,
        VERCEL_PROTECTION_BYPASS_SECRET: bypassSecret,
        FAKE_BROWSER_DIR: browserDir,
        FAKE_INVOCATION_FILE: invocationFile,
        FAKE_CURL_CONFIG_FILE: curlConfigFile,
      });
      const invocation = await readFile(invocationFile, "utf8");
      const curlConfig = await readFile(curlConfigFile, "utf8");
      outputDir =
        result.stdout.match(/output\s+│\s+([^\n]+)/)?.[1]?.trim() ?? "";

      expect(result.exitCode).toBe(0);
      expect(result.stderr).toBe("");
      expect(result.stdout).toContain("Using production guest checkout");
      expect(result.stdout).not.toContain("requires a test user");
      expect(result.stdout).not.toContain(bypassSecret);
      expect(invocation).toContain(
        "tests/prod/billing-guest-lifetime.spec.ts",
      );
      expect(invocation).toContain("email=\npassword=\nauth=guest");
      expect(invocation).not.toContain(bypassSecret);
      expect(curlConfig).toContain(bypassSecret);

      const cliSource = await readFile("coremvp", "utf8");
      expect(cliSource).not.toContain("generated-user.local.json");
      expect(cliSource).not.toContain("write_prod_e2e_credentials_artifact");
      expect(cliSource).toContain("curl -fsS --config -");
      expect(cliSource).not.toMatch(/curl_args\+?=.*vercel_bypass_secret/);
    } finally {
      if (outputDir.startsWith(join(templateDir, "tmp/tests/prod-e2e-"))) {
        await rm(outputDir, { recursive: true, force: true });
      }
      await rm(scratch, { recursive: true, force: true });
    }
  });

  test("customer Vercel updates preserve secret sensitivity and setup order", async () => {
    const deployment = await readFile(
      "src/content/docs/deployment/vercel.mdx",
      "utf8",
    );
    const faq = await readFile("src/content/docs/reference/faq.mdx", "utf8");

    // The step-by-step Vercel guide lives on coremvp.com.
    expect(deployment).toContain("https://coremvp.com/en/docs/deployment/vercel");
    expect(deployment).not.toContain("vercel env update <key> production");

    const environmentStep = faq.indexOf("Add the required environment values");
    const deploymentStep = faq.indexOf("Deploy and prove Auth");
    expect(environmentStep).toBeGreaterThan(-1);
    expect(deploymentStep).toBeGreaterThan(environmentStep);
    const testMode = faq.indexOf("Configure Stripe test-mode");
    const liveMode = faq.indexOf("Configure matching live Stripe");
    expect(testMode).toBeGreaterThan(-1);
    expect(liveMode).toBeGreaterThan(testMode);
  });

  test("customer Vercel setup separates personal and team scope commands", async () => {
    const files = [
      ".agents/skills/local-development/SKILL.md",
      "src/content/docs/getting-started/configuration.mdx",
    ];

    for (const path of files) {
      const source = await readFile(path, "utf8");
      expect(source).toContain("bunx vercel teams ls");
      expect(source).toMatch(/bunx vercel project ls(?:`|\r?\n)/);
      expect(source).toContain("bunx vercel project ls --scope <team-slug>");
      expect(source).toMatch(
        /bunx vercel link --project <project-name>(?:`|\r?\n)/,
      );
      expect(source).toContain(
        "bunx vercel link --project <project-name> --scope <team-slug>",
      );
      expect(source).not.toContain("<team-or-account>");
    }
  });

  test("customer webhook selection matches the exact handled event set", async () => {
    const webhookSource = await readFile(
      "src/services/billing/webhook.ts",
      "utf8",
    );
    const owner = webhookSource.match(
      /relevantStripeWebhookEvents = new Set<Stripe\.Event\.Type>\(\[([\s\S]*?)\]\);/,
    );
    expect(owner).not.toBeNull();
    const expected = [...(owner?.[1].matchAll(/['"]([^'"]+)['"]/g) ?? [])]
      .map((match) => match[1])
      .sort();

    for (const path of [
      "src/content/docs/features/payments.mdx",
      "src/content/docs/reference/api-routes.mdx",
    ]) {
      const source = await readFile(path, "utf8");
      const actual = [
        ...new Set(
          [
            ...source.matchAll(
              /(?:product|price|checkout\.session|customer\.subscription|invoice)\.(?:created|updated|deleted|completed|paid)/g,
            ),
          ].map((match) => match[0]),
        ),
      ].sort();
      expect(actual).toEqual(expected);
    }
  });
});

describe("hosted smoke", () => {
  let server: ReturnType<typeof Bun.serve>;
  let baseUrl: string;
  let stallRootRequest = false;

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      fetch(request) {
        const path = new URL(request.url).pathname;
        if (path === "/" && stallRootRequest) {
          return new Promise<Response>(() => {});
        }
        if (path === "/" || path === "/api/health") {
          return new Response("ok");
        }
        if (path === "/pricing") {
          return new Response("not configured", { status: 404 });
        }
        return new Response("missing", { status: 404 });
      },
    });
    baseUrl = `http://127.0.0.1:${server.port}`;
  });

  afterAll(() => server.stop(true));

  test("accepts required routes and treats pricing as optional", async () => {
    const result = await runHostedSmoke([baseUrl]);

    expect(result.exitCode).toBe(0);
    expect(result.stdout).toContain("Production app is reachable");
    expect(result.stdout).toContain("HTTP 404 optional");
    expect(result.stdout).toContain("liveness only");
  });

  test("rejects when a required route is unavailable", async () => {
    const result = await runHostedSmoke(["http://127.0.0.1:1"]);

    expect(result.exitCode).toBe(1);
    expect(result.stdout).toContain("Production smoke failed");
  });

  test("terminates when a required route accepts the connection but never responds", async () => {
    stallRootRequest = true;
    const startedAt = performance.now();

    try {
      const result = await runHostedSmokeWithDeadline([baseUrl], 15_000);
      const elapsedMs = performance.now() - startedAt;
      const artifact = await readFile("tmp/tests/hosted-smoke.txt", "utf8");

      expect(result.timedOut).toBe(false);
      expect(result.exitCode).toBe(1);
      expect(elapsedMs).toBeLessThan(15_000);
      expect(result.stdout).toContain("Production smoke failed");
      expect(artifact).toContain("/\t");
      expect(artifact).toContain("request failed");
    } finally {
      stallRootRequest = false;
    }
  }, 18_000);
});


describe("hosted billing safety", () => {
  test("only allows test billing before proceeding", async () => {
    let mode = "live";
    const server = Bun.serve({ port: 0, fetch: () => Response.json({ billing: mode }) });
    const scratchRoot = join(templateDir, "tmp/tests");
    await mkdir(scratchRoot, { recursive: true });
    const scratch = await mkdtemp(join(scratchRoot, "billing-mode-"));
    const fakeCurl = join(scratch, "curl");
    await writeFile(fakeCurl, `#!/bin/sh\nexec /usr/bin/curl -fsS http://127.0.0.1:${server.port}/api/health\n`);
    await chmod(fakeCurl, 0o755);
    try {
      for (const suite of ["billing:lifetime", "billing:subscription"]) {
        for (mode of ["live", "unknown", "test"]) {
          const result = await run(["prod", "e2e", suite], {
            PATH: `${scratch}:${process.env.PATH ?? ""}`,
            TEST_BASE_URL: "https://production.example.com",
            PROD_E2E_AUTH_MODE: "existing",
          });
          const refusal = `This app reports billing mode ${mode}. Run billing checks against your Test environment, which uses test or sandbox billing.`;
          if (mode === "test") {
            expect(result.stderr).not.toContain("This app reports billing mode");
          } else {
            expect(result.exitCode).toBe(1);
            expect(result.stderr).toContain(refusal);
            expect(result.stdout).not.toContain("Selecting production test user");
          }
        }
      }
    } finally {
      server.stop(true);
      await rm(scratch, { recursive: true, force: true });
    }
  });
});
