import { describe, expect, test } from 'bun:test';
import { getCheckoutSuccessCopy } from '../components/checkout-success-page';

describe('checkout continuation', () => {
  test('demo return directs buyers to verified billing state without granting access', () => {
    const copy = getCheckoutSuccessCopy({}, true);
    expect(copy.isError).toBe(false);
    expect(copy.description).toContain('verified payment state');
  });
  test('checkout failure takes precedence over the ordinary or demo continuation', () => {
    for (const demo of [false, true]) {
      const copy = getCheckoutSuccessCopy({ error: ['Checkout unavailable.'], error_description: 'Sign in first.' }, demo);
      expect(copy.isError).toBe(true);
      expect(copy.title).toBe('Checkout unavailable.');
      expect(copy.description).toBe('Sign in first.');
    }
  });
});
