import { expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

const templateDir = new URL("../..", import.meta.url).pathname;
const catalogInputs = Object.fromEntries(
  [
    "INDIVIDUAL_PRODUCT_ID", "INDIVIDUAL_PRICE_ID",
    "TEAM_PRODUCT_ID", "TEAM_PRICE_ID",
    "STARTER_PRODUCT_ID", "STARTER_PRICE_ID_MONTHLY", "STARTER_PRICE_ID_YEARLY",
    "PRO_PRODUCT_ID", "PRO_PRICE_ID_MONTHLY", "PRO_PRICE_ID_YEARLY",
    "BUSINESS_PRODUCT_ID", "BUSINESS_PRICE_ID_MONTHLY", "BUSINESS_PRICE_ID_YEARLY",
  ].map((name) => [
    `NEXT_PUBLIC_STRIPE_${name}`,
    `${name.includes("PRODUCT") ? "prod" : "price"}_local${name}`,
  ]),
);

for (const suite of ["billing:lifetime", "billing:subscription"]) {
  for (const headed of [false, true]) {
    test(`${suite} loads file-defined catalog into its ${headed ? "headed" : "headless"} child`, async () => {
      const scratchRoot = join(templateDir, "tmp/tests");
      await mkdir(scratchRoot, { recursive: true });
      const fixture = await mkdtemp(join(scratchRoot, "local-e2e-env-"));
      const bin = join(fixture, "bin");
      const output = join(fixture, "child.json");
      const secret = "sk_test_local_env_fixture";
      const checkoutId = createHash("sha256").update(fixture).digest("hex").slice(0, 16);

      try {
        await Promise.all([
          mkdir(bin),
          mkdir(join(fixture, "node_modules"), { recursive: true }),
          mkdir(join(fixture, "e2e"), { recursive: true }),
          mkdir(join(fixture, "src/config"), { recursive: true }),
        ]);
        for (const file of ["coremvp", "src/config/pricing.config.ts", "src/config/stripe-catalog.ts"]) {
          await writeFile(join(fixture, file), await readFile(join(templateDir, file)), { mode: 0o755 });
        }
        // Entirely synthetic settings; the real CLI reads only this disposable file.
        await writeFile(join(fixture, ".env.local"), [
          "NEXT_PUBLIC_STRIPE_MODE=test",
          ...Object.entries(catalogInputs).map(([key, value]) => `${key}=${value}`),
          `STRIPE_SECRET_KEY=${secret}`,
          "NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_local_env_fixture",
          "STRIPE_WEBHOOK_SECRET=whsec_local_env_fixture",
        ].join("\n") + "\n", { mode: 0o600 });

        // Provider/app/browser dependencies are controlled beyond the CLI env seam.
        await writeFile(join(bin, "bunx"), `#!/bin/sh
if [ "$1" = "supabase" ]; then
cat <<'STATUS'
API URL: http://supabase.test:54321
Publishable key: sb_publishable_local_fixture
Secret key: sb_secret_local_fixture
DB URL: postgres://local_fixture
STATUS
exit 0
fi
if [ "$1" = "--no-install" ]; then shift; fi
if [ "$1 $2" = "playwright install" ]; then exit 0; fi
exec "$TEST_BUN" --no-env-file "$TEST_CONSUMER" "$@"
`, { mode: 0o755 });
        await writeFile(join(bin, "curl"), `#!/bin/sh
printf '%s' '${JSON.stringify({ runtimeContract: "coremvp-tanstack-start-local-e2e-v1", checkoutId })}'
`, { mode: 0o755 });

        const consumer = join(fixture, "consumer.ts");
        await writeFile(consumer, `
import { lifetimeTiers, subscriptionTiers } from './src/config/pricing.config';
import { getStripeLifetimeOffer, getStripeSubscriptionOffer } from './src/config/stripe-catalog';
await Bun.write(process.env.TEST_OUTPUT!, JSON.stringify({
  lifetime: lifetimeTiers.map(tier => { const offer = getStripeLifetimeOffer(tier.id); return { price: offer.priceId, product: offer.productId }; }),
  subscription: subscriptionTiers.map(tier => ({ monthly: getStripeSubscriptionOffer(tier.id, "monthly").priceId, yearly: getStripeSubscriptionOffer(tier.id, "yearly").priceId, product: getStripeSubscriptionOffer(tier.id, "monthly").productId })),
  appUrl: process.env.NEXT_PUBLIC_APP_URL,
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
  baseUrl: process.env.TEST_BASE_URL,
  headed: process.env.PLAYWRIGHT_HEADED,
  args: process.argv.slice(2),
}));
`);
        const result = Bun.spawnSync([
          join(fixture, "coremvp"), "e2e", suite, ...(headed ? ["--headed"] : []),
        ], {
          cwd: fixture,
          env: {
            PATH: `${bin}:${process.env.PATH ?? ""}`,
            TMPDIR: fixture,
            COREMVP_WEB_PORT: "3456",
            TEST_BUN: process.execPath,
            TEST_CONSUMER: consumer,
            TEST_OUTPUT: output,
          },
          timeout: 10000,
        });

        expect(result.exitCode, result.stderr.toString()).toBe(0);
        // Rerunning setup with the same values must not restart an active app.
        const settingsPath = join(fixture, ".env.local");
        const beforeSync = await stat(settingsPath);
        const beforeContents = await readFile(settingsPath);
        const repeatedSync = Bun.spawnSync([join(fixture, "coremvp"), "env", "sync"], {
          cwd: fixture,
          env: {
            PATH: `${bin}:${process.env.PATH ?? ""}`,
            TMPDIR: fixture,
            COREMVP_WEB_PORT: "3456",
          },
          timeout: 10000,
        });
        expect(repeatedSync.exitCode).toBe(0);
        const afterSync = await stat(settingsPath);
        expect(afterSync.ino).toBe(beforeSync.ino);
        expect(afterSync.mtimeMs).toBe(beforeSync.mtimeMs);
        expect(await readFile(settingsPath)).toEqual(beforeContents);
        const observed = JSON.parse(await readFile(output, "utf8"));
        expect(observed.lifetime).toEqual(["INDIVIDUAL", "TEAM"].map(tier => ({
          price: catalogInputs[`NEXT_PUBLIC_STRIPE_${tier}_PRICE_ID`],
          product: catalogInputs[`NEXT_PUBLIC_STRIPE_${tier}_PRODUCT_ID`],
        })));
        expect(observed.subscription).toEqual(["STARTER", "PRO", "BUSINESS"].map(tier => ({
          monthly: catalogInputs[`NEXT_PUBLIC_STRIPE_${tier}_PRICE_ID_MONTHLY`],
          yearly: catalogInputs[`NEXT_PUBLIC_STRIPE_${tier}_PRICE_ID_YEARLY`],
          product: catalogInputs[`NEXT_PUBLIC_STRIPE_${tier}_PRODUCT_ID`],
        })));
        expect(observed.appUrl).toBe("http://localhost:3456");
        expect(observed.supabaseUrl).toBe("http://supabase.test:54321");
        expect(observed.baseUrl).toBe("http://localhost:3456");
        expect(observed.headed).toBe(headed ? "true" : "");
        expect(observed.args).toContain(suite === "billing:lifetime"
          ? "tests/lifetime.spec.ts" : "tests/subscription.spec.ts");
        expect(observed.args.includes("--headed")).toBe(headed);
        expect(result.stdout.toString() + result.stderr.toString()).not.toContain(secret);
      } finally {
        await rm(fixture, { recursive: true, force: true });
      }
    });
  }
}

test("Polar lifetime proof rejects either missing used offer before launching Playwright", async () => {
  const scratchRoot = join(templateDir, "tmp/tests");
  await mkdir(scratchRoot, { recursive: true });
  const fixture = await mkdtemp(join(scratchRoot, "polar-lifetime-preflight-"));
  const bin = join(fixture, "bin");
  const marker = join(fixture, "playwright-invoked.txt");
  const checkoutId = createHash("sha256").update(fixture).digest("hex").slice(0, 16);
  const offers = {
    POLAR_INDIVIDUAL_PRODUCT_ID: "00000000-0000-4000-8000-000000000001",
    POLAR_TEAM_PRODUCT_ID: "00000000-0000-4000-8000-000000000002",
  };
  try {
    await Promise.all([
      mkdir(bin),
      mkdir(join(fixture, "node_modules"), { recursive: true }),
      mkdir(join(fixture, "e2e"), { recursive: true }),
      writeFile(join(fixture, "coremvp"), await readFile(join(templateDir, "coremvp")), { mode: 0o755 }),
    ]);
    await writeFile(join(bin, "npx"), `#!/bin/sh
if [ "$1 $2" = "playwright test" ]; then printf '%s\\n' "$*" > "$TEST_MARKER"; fi
exit 0
`, { mode: 0o755 });
    await writeFile(join(bin, "bunx"), `#!/bin/sh
if [ "$1" = "supabase" ]; then
cat <<'STATUS'
API URL: http://supabase.test:54321
Publishable key: sb_publishable_local_fixture
Secret key: sb_secret_local_fixture
DB URL: postgres://local_fixture
STATUS
exit 0
fi
if [ "$1" = "--no-install" ]; then shift; fi
if [ "$1 $2" = "playwright test" ]; then printf '%s\\n' "$*" > "$TEST_MARKER"; fi
exit 0
`, { mode: 0o755 });
    await writeFile(join(bin, "curl"), `#!/bin/sh
printf '%s' '${JSON.stringify({ runtimeContract: "coremvp-tanstack-start-local-e2e-v1", checkoutId })}'
`, { mode: 0o755 });
    for (const missing of [...Object.keys(offers), null]) {
      // Only this disposable, synthetic env file is consumed by the actual CLI.
      await writeFile(join(fixture, ".env.local"), [
        "PAYMENT_PROVIDER=polar",
        "POLAR_ENVIRONMENT=sandbox",
        "POLAR_ACCESS_TOKEN=fixture-token",
        "POLAR_WEBHOOK_SECRET=fixture-signing-secret",
        "POLAR_ORGANIZATION_ID=00000000-0000-4000-8000-000000000003",
        ...Object.entries(offers).filter(([key]) => key !== missing).map(([key, value]) => `${key}=${value}`),
      ].join("\n") + "\n", { mode: 0o600 });
      const result = Bun.spawnSync([join(fixture, "coremvp"), "e2e", "billing:lifetime"], {
        cwd: fixture,
        env: { PATH: `${bin}:${process.env.PATH ?? ""}`, TMPDIR: fixture, TEST_MARKER: marker },
        timeout: 10000,
      });
      if (missing) {
        expect(result.exitCode).not.toBe(0);
        expect(result.stderr.toString()).toContain(missing);
        expect(await Bun.file(marker).exists()).toBe(false);
      } else {
        expect(result.exitCode, result.stderr.toString()).toBe(0);
        expect(await readFile(marker, "utf8")).toContain("tests/lifetime.spec.ts");
      }
    }
  } finally {
    await rm(fixture, { recursive: true, force: true });
  }
});

test('env sync warns only for selected checkout prerequisites, without requiring optional offers', async () => {
  const scratchRoot = join(templateDir, 'tmp/tests');
  await mkdir(scratchRoot, { recursive: true });
  const fixture = await mkdtemp(join(scratchRoot, 'billing-sync-'));
  try {
    const bin = join(fixture, 'bin');
    await mkdir(bin);
    await writeFile(join(fixture, 'coremvp'), await readFile(join(templateDir, 'coremvp')), { mode: 0o755 });
    await writeFile(join(bin, 'bunx'), `#!/bin/sh
cat <<'STATUS'
API URL: http://supabase.test:54321
Publishable key: sb_publishable_fixture
Secret key: sb_secret_fixture
DB URL: postgres://local_fixture
STATUS
`, { mode: 0o755 });
    for (const provider of ['stripe', 'polar']) {
      await writeFile(join(fixture, '.env.local'), `PAYMENT_PROVIDER=${provider}\n`, { mode: 0o600 });
      const result = Bun.spawnSync([join(fixture, 'coremvp'), 'env', 'sync'], {
        cwd: fixture, env: { PATH: `${bin}:${process.env.PATH ?? ''}` }, timeout: 10000,
      });
      const output = result.stdout.toString() + result.stderr.toString();
      expect(result.exitCode, output).toBe(0);
      expect(output).toContain(provider === 'polar' ? 'POLAR_ACCESS_TOKEN is not ready' : 'is not ready for new Stripe checkout');
      expect(output).not.toContain(provider === 'polar' ? 'is not ready for new Stripe checkout' : 'POLAR_ACCESS_TOKEN is not ready');
      expect(output).not.toContain('PRODUCT_ID is not ready');
      expect(output).not.toContain('sb_secret_fixture');
    }
  } finally { await rm(fixture, { recursive: true, force: true }); }
});
