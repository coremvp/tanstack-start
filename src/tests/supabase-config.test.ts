import { describe, expect, test } from 'bun:test';
import { hasSupabaseConfig } from '../lib/supabase/config';

describe('Supabase configuration', () => {
  test('requires both non-empty settings', () => {
    expect(hasSupabaseConfig(undefined, 'key')).toBe(false);
    expect(hasSupabaseConfig('url', undefined)).toBe(false);
    expect(hasSupabaseConfig('', 'key')).toBe(false);
    expect(hasSupabaseConfig('url', '  ')).toBe(false);
    expect(hasSupabaseConfig('url', 'key')).toBe(true);
  });
});
