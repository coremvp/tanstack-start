import { expect, test } from 'bun:test';

test('Polar raw ingress verifies signatures before unknown-type handling and bounds body size', () => {
  const result = Bun.spawnSync([process.execPath, '--no-env-file', new URL('./fixtures/polar-webhook-ingress.ts', import.meta.url).pathname], { env: { PATH: process.env.PATH }, timeout: 10000 });
  expect(result.exitCode, result.stderr.toString()).toBe(0);
});
