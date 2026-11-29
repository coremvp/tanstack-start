import { afterEach, describe, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import {
  chmod,
  cp,
  mkdir,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import path from "node:path";

const fixtureRoots: string[] = [];
const routeAdapterRelativePath =
  "src/routes/i18n/$.tsx";
const requiredSourceFiles = [
  "README.md",
  "config.ts",
  "messages.ts",
  "validation.ts",
  "content/en/documentation.mdx",
  "content/fr/documentation.mdx",
  "components/locale-select.tsx",
  "components/showcase-shell.tsx",
  "pages/overview.tsx",
  "pages/landing.tsx",
  "pages/pricing.tsx",
  "pages/dashboard.tsx",
  "pages/documentation.tsx",
  "showcase-router.tsx",
];

const disabledConfig = `{
  "enabled": false,
  "defaultLocale": "en",
  "locales": ["en", "fr"]
}
`;

const createFixture = async () => {
  const fixtureRoot = path.join(
    process.cwd(),
    "tmp/tests",
    `i18n-feature-${crypto.randomUUID()}`,
  );
  const featureDir = path.join(fixtureRoot, "examples/i18n");

  fixtureRoots.push(fixtureRoot);
  await mkdir(path.join(fixtureRoot, "scripts/features"), { recursive: true });
  await mkdir(path.join(featureDir, "messages"), { recursive: true });
  await cp(
    path.join(process.cwd(), "coremvp"),
    path.join(fixtureRoot, "coremvp"),
  );
  await cp(
    path.join(process.cwd(), "scripts/features/i18n.mjs"),
    path.join(fixtureRoot, "scripts/features/i18n.mjs"),
  );
  await chmod(path.join(fixtureRoot, "coremvp"), 0o755);

  await writeFile(path.join(featureDir, "config.json"), disabledConfig);
  await writeFile(
    path.join(featureDir, "messages/en.json"),
    `${JSON.stringify({ showcase: { title: "Internationalization" } }, null, 2)}\n`,
  );
  await writeFile(
    path.join(featureDir, "messages/fr.json"),
    `${JSON.stringify({ showcase: { title: "Internationalisation" } }, null, 2)}\n`,
  );

  for (const relativePath of requiredSourceFiles) {
    const target = path.join(featureDir, relativePath);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, `canonical source: ${relativePath}\n`);
  }

  const routeAdapterPath = path.join(fixtureRoot, routeAdapterRelativePath);
  await mkdir(path.dirname(routeAdapterPath), { recursive: true });
  await writeFile(routeAdapterPath, "canonical i18n route adapter\n");

  return { featureDir, fixtureRoot };
};

const runFeature = (
  fixtureRoot: string,
  command: "enable" | "status",
  extraArgs: string[] = [],
) =>
  spawnSync("./coremvp", ["feature", command, "i18n", ...extraArgs], {
    cwd: fixtureRoot,
    encoding: "utf8",
    env: { ...process.env },
  });

afterEach(async () => {
  await Promise.all(
    fixtureRoots
      .splice(0)
      .map((fixtureRoot) => rm(fixtureRoot, { force: true, recursive: true })),
  );
});

describe("internationalization feature CLI", () => {
  test("reports disabled status without changing the canonical pack", async () => {
    const fixture = await createFixture();
    const before = await readFile(
      path.join(fixture.featureDir, "config.json"),
      "utf8",
    );

    const result = runFeature(fixture.fixtureRoot, "status");

    expect(result.status).toBe(0);
    expect(result.stdout).toContain(
      "Internationalization showcase is disabled",
    );
    expect(
      await readFile(path.join(fixture.featureDir, "config.json"), "utf8"),
    ).toBe(before);
  });

  test("changes only enabled false to true and is idempotent", async () => {
    const fixture = await createFixture();
    const customerSource = path.join(fixture.featureDir, "pages/landing.tsx");
    await writeFile(customerSource, "customer-owned showcase copy\n");

    const first = runFeature(fixture.fixtureRoot, "enable");
    expect(first.status).toBe(0);
    expect(first.stdout).toContain("Internationalization showcase enabled");
    expect(
      await readFile(path.join(fixture.featureDir, "config.json"), "utf8"),
    ).toBe(disabledConfig.replace("false", "true"));
    expect(await readFile(customerSource, "utf8")).toBe(
      "customer-owned showcase copy\n",
    );

    const second = runFeature(fixture.fixtureRoot, "enable");
    expect(second.status).toBe(0);
    expect(second.stdout).toContain(
      "Internationalization showcase is already enabled",
    );
    expect(
      await readFile(path.join(fixture.featureDir, "config.json"), "utf8"),
    ).toBe(disabledConfig.replace("false", "true"));
    expect(
      (await readdir(fixture.featureDir)).some((name) => name.endsWith(".tmp")),
    ).toBe(false);
  });

  for (const invalidCase of [
    {
      name: "malformed config",
      mutate: async (featureDir: string) =>
        writeFile(path.join(featureDir, "config.json"), '{"enabled": false'),
      error: "JSON is malformed",
    },
    {
      name: "duplicate config owner",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "config.json"),
          '{"enabled": false, "enabled": true, "defaultLocale": "en", "locales": ["en", "fr"]}\n',
        ),
      error: "key is missing or ambiguous: enabled",
    },
    {
      name: "extra config key",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "config.json"),
          '{"enabled": false, "defaultLocale": "en", "locales": ["en", "fr"], "public": true}\n',
        ),
      error: "must contain only enabled, defaultLocale, and locales",
    },
    {
      name: "wrong default locale",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "config.json"),
          disabledConfig.replace(
            '"defaultLocale": "en"',
            '"defaultLocale": "fr"',
          ),
        ),
      error: 'defaultLocale must be "en"',
    },
    {
      name: "wrong locale order",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "config.json"),
          disabledConfig.replace('["en", "fr"]', '["fr", "en"]'),
        ),
      error: 'locales must be exactly ["en", "fr"]',
    },
    {
      name: "missing canonical source",
      mutate: async (featureDir: string) =>
        rm(path.join(featureDir, "content/fr/documentation.mdx")),
      error: "source is missing",
    },
    {
      name: "missing route adapter",
      mutate: async (featureDir: string) =>
        rm(path.join(featureDir, "../..", routeAdapterRelativePath)),
      error: `source is missing: ${routeAdapterRelativePath}`,
    },
    {
      name: "unsupported boolean message",
      mutate: async (featureDir: string) =>
        Promise.all(
          ["en", "fr"].map((locale) =>
            writeFile(
              path.join(featureDir, `messages/${locale}.json`),
              `${JSON.stringify({ showcase: { title: true } }, null, 2)}\n`,
            ),
          ),
        ),
      error: "messages contain an unsupported value",
    },
    {
      name: "whitespace-only message",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "messages/fr.json"),
          `${JSON.stringify({ showcase: { title: "   " } }, null, 2)}\n`,
        ),
      error: "message strings must not be empty",
    },
    {
      name: "numeric value drift",
      mutate: async (featureDir: string) =>
        Promise.all([
          writeFile(
            path.join(featureDir, "messages/en.json"),
            `${JSON.stringify({ showcase: { price: 29 } }, null, 2)}\n`,
          ),
          writeFile(
            path.join(featureDir, "messages/fr.json"),
            `${JSON.stringify({ showcase: { price: 30 } }, null, 2)}\n`,
          ),
        ]),
      error: "message catalogs must contain the same keys and numeric values",
    },
    {
      name: "catalog key drift",
      mutate: async (featureDir: string) =>
        writeFile(
          path.join(featureDir, "messages/fr.json"),
          `${JSON.stringify({ showcase: { heading: "Internationalisation" } }, null, 2)}\n`,
        ),
      error: "message catalogs must contain the same keys",
    },
  ]) {
    test(`fails closed for ${invalidCase.name}`, async () => {
      const fixture = await createFixture();
      await invalidCase.mutate(fixture.featureDir);
      const before = await readFile(
        path.join(fixture.featureDir, "config.json"),
        "utf8",
      ).catch(() => "missing");

      const result = runFeature(fixture.fixtureRoot, "enable");

      expect(result.status === 0).toBe(false);
      expect(result.stderr).toContain(invalidCase.error);
      expect(
        await readFile(
          path.join(fixture.featureDir, "config.json"),
          "utf8",
        ).catch(() => "missing"),
      ).toBe(before);
    });
  }

  test("rejects extra activation arguments before changing config", async () => {
    const fixture = await createFixture();

    const result = runFeature(fixture.fixtureRoot, "enable", ["fr"]);

    expect(result.status === 0).toBe(false);
    expect(result.stderr).toContain(
      "accept exactly one command and one feature name",
    );
    expect(
      await readFile(path.join(fixture.featureDir, "config.json"), "utf8"),
    ).toBe(disabledConfig);
  });

  test("requires enabled canonical state before the i18n E2E dispatcher can run", async () => {
    const fixture = await createFixture();
    const marker = path.join(fixture.fixtureRoot, "bunx-invoked.txt");
    const binDir = path.join(fixture.fixtureRoot, "bin");
    await mkdir(binDir);
    await writeFile(
      path.join(binDir, "bunx"),
      `#!/bin/sh\nprintf '%s\\n' "$*" > "${marker}"\n`,
    );
    await chmod(path.join(binDir, "bunx"), 0o755);

    const result = spawnSync("./coremvp", ["e2e", "i18n"], {
      cwd: fixture.fixtureRoot,
      encoding: "utf8",
      env: { ...process.env, PATH: `${binDir}:${process.env.PATH ?? ""}` },
    });

    expect(result.status === 0).toBe(false);
    expect(result.stderr).toContain("Internationalization is not ready");
    expect(await Bun.file(marker).exists()).toBe(false);
  });
});
