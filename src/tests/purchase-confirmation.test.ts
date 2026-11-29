import { expect, test } from "bun:test";

for (const fixture of [
  "purchase-confirmation-service",
  "purchase-confirmation-providers",
  "purchase-confirmation-polar",
]) {
  test(`${fixture} preserves initial-purchase email authority and delivery truth`, () => {
    const result = Bun.spawnSync(
      [
        process.execPath,
        "--no-env-file",
        new URL(`./fixtures/${fixture}.ts`, import.meta.url).pathname,
      ],
      {
        env: { ...process.env },
        timeout: 20000,
      },
    );
    expect(result.exitCode, result.stderr.toString()).toBe(0);
  });
}
