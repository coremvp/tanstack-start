import { describe, expect, test } from 'bun:test';
import { resolveStripeCatalogId, resolveStripeCatalogMode } from '../config/stripe-catalog';
import { resolveStripeSecretKey } from '../utils/stripe/credentials';

describe('Stripe environment catalog', () => {
  test('defaults to test independently of a production TanStack Start build', () => {
    expect(resolveStripeCatalogMode()).toBe('test');
    expect(resolveStripeCatalogMode(' live ')).toBe('live');
    expect(() => resolveStripeCatalogMode('production')).toThrow('must be test or live');
  });
  test('leaves each absent offer unconfigured in either mode', () => {
    for (const mode of ['test', 'live'] as const)
      for (const kind of ['price', 'product'] as const)
        for (const value of [undefined, '', ' '])
          expect(resolveStripeCatalogId(value, 'CATALOG_ID', kind, mode)).toBe('');
  });
  test('validates supplied identifiers without a fallback', () => {
    expect(resolveStripeCatalogId(' price_customer ', 'PRICE', 'price')).toBe('price_customer');
    expect(resolveStripeCatalogId(' prod_customer ', 'PRODUCT', 'product')).toBe('prod_customer');
    expect(() => resolveStripeCatalogId('prod_wrong', 'PRICE', 'price')).toThrow('Stripe price_ ID');
    expect(() => resolveStripeCatalogId('price_wrong', 'PRODUCT', 'product')).toThrow('Stripe prod_ ID');
    expect(() => resolveStripeCatalogId('price_invalid value', 'PRICE', 'price')).toThrow('Stripe price_ ID');
  });
  test('matches the server key to the selected catalog without revealing keys', () => {
    expect(resolveStripeSecretKey('test', 'sk_test_fixture', 'sk_live_fixture')).toBe('sk_test_fixture');
    expect(resolveStripeSecretKey('live', 'sk_live_primary')).toBe('sk_live_primary');
    expect(resolveStripeSecretKey('live', 'sk_test_fixture', 'rk_live_override')).toBe('rk_live_override');
    for (const [mode, key] of [['test', 'sk_live_fixture'], ['live', 'sk_test_fixture']] as const)
      expect(() => resolveStripeSecretKey(mode, key)).toThrow(`Configure a ${mode} Stripe secret key`);
    expect(() => resolveStripeSecretKey('test', undefined, 'sk_live_fixture')).toThrow('Configure a test');
  });
});

function inspect(env: Record<string, string>, expression: string) {
  const child = Bun.spawnSync([process.execPath, '--no-env-file', '--eval', expression], {
    cwd: new URL('../..', import.meta.url).pathname,
    env: { PATH: process.env.PATH ?? '', ...env }, timeout: 10000,
  });
  return { status: child.exitCode, output: child.stdout.toString(), error: child.stderr.toString() };
}

const inspectOffers = (env: Record<string, string>) => inspect(env, `
  const { getStripeLifetimeOffer, getStripeSubscriptionOffer, getApprovedCheckoutMode } = await import('./src/config/stripe-catalog');
  const lifetime = getStripeLifetimeOffer('tier-individual');
  console.log(JSON.stringify({lifetime, missing: getStripeLifetimeOffer('tier-enterprise'),
    recurring: getStripeSubscriptionOffer('tier-pro', 'monthly'),
    selected: getApprovedCheckoutMode(lifetime.priceId),
    empty: getApprovedCheckoutMode(''), unknown: getApprovedCheckoutMode('price_unknown')}));
`);

test('shared pricing imports with malformed unused Stripe catalog and no credentials', () => {
  const result = inspect({ PAYMENT_PROVIDER: 'polar', NEXT_PUBLIC_STRIPE_MODE: 'wrong', NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID: 'wrong' }, `
    const { lifetimeTiers, subscriptionTiers } = await import('./src/config/pricing.config');
    console.log(JSON.stringify({ lifetime: lifetimeTiers[0].id, recurring: subscriptionTiers[0].id }));
  `);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.output).lifetime).toBe('tier-individual');
});

for (const mode of ['test', 'live']) {
  test(`${mode} accepts one mapped offer and leaves other offers unavailable`, () => {
    const result = inspectOffers({ NEXT_PUBLIC_STRIPE_MODE: mode, NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID: 'price_owned' });
    expect(result.status).toBe(0);
    expect(JSON.parse(result.output)).toEqual({ lifetime: { priceId: 'price_owned', productId: '' },
      missing: { priceId: '', productId: '' }, recurring: { priceId: '', productId: '' },
      selected: 'payment', empty: null, unknown: null });
  });
}

test('selected offer rejects a nonempty invalid mapping or invalid mode', () => {
  const invalid = inspectOffers({ NEXT_PUBLIC_STRIPE_MODE: 'live', NEXT_PUBLIC_STRIPE_INDIVIDUAL_PRICE_ID: 'prod_wrong' });
  expect(invalid.status).not.toBe(0);
  expect(invalid.error).toContain('Stripe price_ ID');
  const mode = inspectOffers({ NEXT_PUBLIC_STRIPE_MODE: 'wrong' });
  expect(mode.status).not.toBe(0);
  expect(mode.error).toContain('must be test or live');
});

test('retained price classification needs no credentials, valid mode or other offer mappings', () => {
  const result = inspect({ NEXT_PUBLIC_STRIPE_MODE: 'wrong', NEXT_PUBLIC_STRIPE_PRO_PRICE_ID_YEARLY: 'price_retained' }, `
    const { findStripeOffer } = await import('./src/config/stripe-catalog');
    console.log(JSON.stringify(findStripeOffer('price_retained')));
  `);
  expect(result.status).toBe(0);
  expect(JSON.parse(result.output)).toEqual({ tierId: 'tier-pro', mode: 'subscription', billingPeriod: 'yearly' });
});
