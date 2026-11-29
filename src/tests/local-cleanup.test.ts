import { expect, test } from "bun:test";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { spawnSync } from "node:child_process";

const require = createRequire(import.meta.url);

test("local fixture teardown completes after a deadline and exposes cleanup failures", () => {
  const root = resolve(import.meta.dir, "../..");
  const directory = mkdtempSync(join(root, "tmp/local-cleanup-"));
  const marker = join(directory, "cleanup-completed");
  try {
    writeFileSync(
      join(directory, "playwright.config.ts"),
      `export default {
      testDir: ".", testMatch: "fixture.spec.ts", timeout: 500,
      retries: 0, workers: 1, reporter: "json", outputDir: "results"
    };`,
    );
    writeFileSync(
      join(directory, "fixture.spec.ts"),
      `
      import { test } from "@playwright/test";
      import { writeFile } from "node:fs/promises";
      import { localCleanup } from ${JSON.stringify(join(root, "e2e/utils/local-cleanup.ts"))};
      const registerCleanup = localCleanup(test);
      test("deadline", async () => {
        registerCleanup(async () => {
          await new Promise(resolve => setTimeout(resolve, 100));
          await writeFile(${JSON.stringify(marker)}, "complete");
        });
        await new Promise(() => {});
      });
      test("cleanup failure", async () => {
        registerCleanup(async () => { throw new Error("guarded cleanup failed"); });
      });
    `,
    );
    const result = spawnSync(
      "node",
      [
        require.resolve("@playwright/test/cli"),
        "test",
        "--config",
        join(directory, "playwright.config.ts"),
      ],
      {
        cwd: root,
        timeout: 15_000,
        encoding: "utf8",
        env: { PATH: process.env.PATH, NODE_ENV: "test", CI: "1" },
      },
    );
    expect(result.error).toBeUndefined();
    expect(result.status).toBe(1);
    expect(readFileSync(marker, "utf8")).toBe("complete");
    const report = JSON.parse(result.stdout);
    const cases = report.suites.flatMap(
      (suite: { specs: unknown[] }) => suite.specs,
    );
    expect(cases).toHaveLength(2);
    expect(cases[0].tests[0].results[0].status).toBe("timedOut");
    expect(cases[1].tests[0].results[0].status).toBe("failed");
    expect(cases[1].tests[0].results[0].errors[0].message).toContain(
      "guarded cleanup failed",
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}, 20_000);
