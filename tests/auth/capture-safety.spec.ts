import { expect, test } from '@playwright/test';
import { spawnSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, readdir, symlink, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const templateDir = fileURLToPath(new URL('../..', import.meta.url));
test.use({ trace: 'off', video: 'off', screenshot: 'off' });

async function filesIn(directory: string): Promise<string[]> {
  const result: string[] = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) result.push(...await filesIn(path));
    else if (entry.isFile()) result.push(path);
  }
  return result;
}

for (const headed of [false, true]) {
  test(`Auth capture omits credentials on success and failure (${headed ? 'headed' : 'headless'})`, async ({}, info) => {
    const fixture = info.outputPath('fixture');
    const bin = join(fixture, 'bin');
    await mkdir(bin, { recursive: true });
    await mkdir(join(fixture, 'tests/auth'), { recursive: true });
    await mkdir(join(fixture, 'src/config'), { recursive: true });
    for (const file of ['coremvp', 'package.json', 'bun.lock', 'src/config/pricing.config.ts', 'src/config/stripe-catalog.ts']) {
      await copyFile(join(templateDir, file), join(fixture, file));
    }
    await symlink(join(templateDir, 'node_modules'), join(fixture, 'node_modules'), 'dir');
    // Only lifecycle dependencies are controlled. The CLI, config, Auth fixture,
    // installed browser/runner and artifact writers remain the production owners.
    await writeFile(join(fixture, 'playwright.config.ts'), `
import original from ${JSON.stringify(join(templateDir, 'playwright.config.ts'))};
export default { ...original, testDir: './tests',
  outputDir: './tmp/tests/playwright-results',
  reporter: [['list', { printSteps: true }], ['html', { outputFolder: './tmp/tests/playwright-report', open: 'never' }]] };
`);
    const checkoutId = createHash('sha256').update(fixture).digest('hex').slice(0, 16);
    await writeFile(join(bin, 'curl'), `#!/bin/sh
printf '%s' '${JSON.stringify({ runtimeContract: 'coremvp-tanstack-start-local-e2e-v1', checkoutId })}'
`, { mode: 0o755 });
    await writeFile(join(bin, 'bun'), '#!/bin/sh\necho "Unexpected package installation in inert capture proof." >&2\nexit 77\n', { mode: 0o755 });
    await writeFile(join(bin, 'bunx'), `#!/bin/sh
if [ "$1" = "supabase" ]; then
cat <<'STATUS'
API URL: http://localhost:54321
Publishable key: sb_publishable_inert_fixture
Secret key: sb_secret_inert_fixture
DB URL: postgres://local_inert_fixture
STATUS
exit 0
fi
if [ "$1" = "--no-install" ]; then shift; fi
if [ "$1 $2" = "playwright install" ]; then exit 0; fi
if [ "$1 $2" = "playwright test" ]; then
shift 2
if [ "$AUTH_CAPTURE_WIRING" = "1" ]; then
exec "$AUTH_CAPTURE_NODE" -e 'require("node:fs").writeFileSync(process.env.AUTH_CAPTURE_WIRING_OUTPUT, JSON.stringify({ args: process.argv.slice(1), noCopyPrompt: process.env.PLAYWRIGHT_NO_COPY_PROMPT }))' -- "$@"
fi
exec "$AUTH_CAPTURE_NODE" "$AUTH_CAPTURE_CLI" test "$@"
fi
exit 77
`, { mode: 0o755 });
    const environment = {
      PATH: `${bin}:${process.env.PATH ?? ''}`,
      HOME: process.env.HOME,
      TMPDIR: fixture,
      CI: '1',
      COREMVP_WEB_PORT: '3456',
      AUTH_CAPTURE_NODE: process.execPath,
      AUTH_CAPTURE_CLI: join(templateDir, 'node_modules/@playwright/test/cli.js'),
      AUTH_CAPTURE_WIRING_OUTPUT: join(fixture, 'wiring.json'),
      ...(process.env.PLAYWRIGHT_BROWSERS_PATH ? { PLAYWRIGHT_BROWSERS_PATH: process.env.PLAYWRIGHT_BROWSERS_PATH } : {}),
    };
    for (const selector of ['auth', 'auth:signup', 'auth:signin', 'auth:signout']) {
      const result = spawnSync(join(fixture, 'coremvp'), ['e2e', selector, ...(headed ? ['--headed'] : [])], {
        cwd: fixture, env: { ...environment, AUTH_CAPTURE_WIRING: '1' }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000,
      });
      await writeFile(info.outputPath(`wiring-${selector.replace(':', '-')}.stdout.log`), result.stdout ?? '');
      await writeFile(info.outputPath(`wiring-${selector.replace(':', '-')}.stderr.log`), result.stderr ?? '');
      expect(result.status).toBe(0);
      const observed = JSON.parse(await readFile(environment.AUTH_CAPTURE_WIRING_OUTPUT, 'utf8'));
      expect(observed.args).toContain('--reporter=dot');
      expect(observed.noCopyPrompt).toBe('1');
      expect(observed.args.includes('--headed')).toBe(headed);
      expect(observed.args.filter((arg: string) => arg.endsWith('.spec.ts'))).toEqual(selector === 'auth'
        ? ['tests/auth/signup.spec.ts', 'tests/auth/signin.spec.ts', 'tests/auth/recovery-compatibility.spec.ts', 'tests/auth/signout.spec.ts']
        : [`tests/auth/${selector.slice(5)}.spec.ts`]);
    }
    for (const file of ['signin', 'recovery-compatibility', 'signout']) {
      await writeFile(join(fixture, `tests/auth/${file}.spec.ts`), 'export {};\n');
    }
    for (const phase of ['success', 'failure']) {
      const marker = `noncredential-${randomUUID()}`;
      await writeFile(join(fixture, 'tests/auth/signup.spec.ts'), `
import { expect } from '@playwright/test';
import { test, authCaptureOptions } from ${JSON.stringify(join(templateDir, 'tests/auth/fixtures.ts'))};
import { writeFile } from 'node:fs/promises';
test.use(authCaptureOptions);
test.describe.configure({ retries: 0 });
const marker = process.env.AUTH_CAPTURE_MARKER!;
const recovery = 'https://supabase.invalid/auth/v1/verify?token=' + marker + '&type=recovery&redirect_to=https%3A%2F%2Fapp.invalid%2Fauth%2Fcallback';
const callback = 'https://app.invalid/auth/callback#access_token=' + marker + '&refresh_token=' + marker + '&type=recovery';
test.beforeEach(async ({ trace, video, screenshot }, info) => {
  await writeFile(info.outputPath('effective-options.json'), JSON.stringify({ trace, video, screenshot,
    noCopyPrompt: process.env.PLAYWRIGHT_NO_COPY_PROMPT, reporters: info.config.reporter }));
});
${phase === 'success' ? `
test('issued-link navigation succeeds', async ({ page }) => {
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<body>password setup</body>' }));
  await page.goto(recovery);
  await expect(page).toHaveURL(recovery);
  await page.goto(callback);
  await expect(page).toHaveURL(callback);
});
` : `
test('navigation error retains a safe failure', async ({ page }) => {
  await page.route('**/*', route => route.abort('failed'));
  await page.goto(recovery);
});
test('URL assertion retains a safe failure', async ({ page }) => {
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<body>password setup</body>' }));
  await page.goto(callback);
  await expect(page).toHaveURL('https://app.invalid/completed', { timeout: 500 });
});
test('SDK error retains a safe failure', async () => {
  const error = new Error('Auth SDK error ' + marker, { cause: new Error(marker) });
  error.name = 'AuthApiError';
  throw error;
});
const late = test.extend({ context: async ({ context }, use) => {
  await use(context);
  throw new Error('Auth fixture cleanup error ' + marker);
} });
late('context teardown retains a safe failure', async ({ page }) => {
  await page.route('**/*', route => route.fulfill({ contentType: 'text/html', body: '<body>ready</body>' }));
  await page.goto('https://app.invalid/');
});
`}
`);
      const result = spawnSync(join(fixture, 'coremvp'), ['e2e', 'auth', ...(headed ? ['--headed'] : [])], {
        cwd: fixture, env: { ...environment, AUTH_CAPTURE_MARKER: marker }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 45000,
      });
      const phaseDir = info.outputPath(phase);
      await mkdir(phaseDir, { recursive: true });
      await writeFile(join(phaseDir, 'stdout.log'), result.stdout ?? '');
      await writeFile(join(phaseDir, 'stderr.log'), result.stderr ?? '');
      expect(result.error).toBeUndefined();
      expect(result.status).toBe(phase === 'success' ? 0 : 1);
      const outputFiles = await filesIn(join(fixture, 'tmp/tests'));
      for (const file of outputFiles) {
        const copy = join(phaseDir, file.slice(join(fixture, 'tmp/tests').length + 1));
        await mkdir(dirname(copy), { recursive: true });
        await copyFile(file, copy);
      }
      for (const file of await filesIn(phaseDir)) {
        expect((await readFile(file)).includes(Buffer.from(marker))).toBe(false);
        expect(/(?:trace\.zip|\.png|\.webm|\.html)$/.test(file)).toBe(false);
        if (file.endsWith('effective-options.json')) {
          const options = JSON.parse(await readFile(file, 'utf8'));
          expect(options).toEqual({ trace: 'off', video: 'off', screenshot: 'off', noCopyPrompt: '1', reporters: [['dot']] });
        }
      }
      const lastRun = JSON.parse(await readFile(join(phaseDir, 'playwright-results/.last-run.json'), 'utf8'));
      expect(lastRun.status).toBe(phase === 'success' ? 'passed' : 'failed');
      expect(lastRun.failedTests).toHaveLength(phase === 'success' ? 0 : 4);
      if (phase === 'failure') {
        const failures = outputFiles.filter(file => file.endsWith('error-context.md'));
        expect(failures).toHaveLength(4);
        for (const file of failures) {
          const content = await readFile(file, 'utf8');
          expect(content).toContain('credential-bearing details omitted');
          expect(content).toMatch(/signup\.spec\.ts:\d+:\d+/);
        }
      }
    }
  });
}
