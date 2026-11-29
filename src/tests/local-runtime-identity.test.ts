import { expect, test } from 'bun:test';
import { createHash } from 'node:crypto';
import { realpathSync } from 'node:fs';
import { assertLocalRuntimeIdentity, localRuntimeContract } from '../../e2e/utils/local-fixtures';

const root = realpathSync(new URL('../..', import.meta.url).pathname);
const checkoutId = createHash('sha256').update(root).digest('hex').slice(0, 16);

test('local direct proof accepts only its native framework and current checkout', () => {
  expect(() => assertLocalRuntimeIdentity({ runtimeContract: localRuntimeContract, checkoutId }, root)).not.toThrow();
  for (const body of [null, {}, { runtimeContract: 'coremvp-nextjs-local-e2e-v1', checkoutId }, { runtimeContract: localRuntimeContract, checkoutId: 'foreign-checkout' }])
    expect(() => assertLocalRuntimeIdentity(body, root)).toThrow('this TanStack Start checkout');
});
