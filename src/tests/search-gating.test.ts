import { describe, expect, test } from 'bun:test';

import { isSlugInGatedPath } from '@/lib/gating-paths';
import { omitGatedSearchResults } from '@/lib/search-gating';

describe('public docs search gating', () => {
  test('removes every result that belongs to a gated page', () => {
    const results = [
      {
        type: 'page',
        url: '/docs/customization/premium-example',
        content: 'Premium Example',
      },
      {
        type: 'heading',
        url: '/docs/customization/premium-example#protected-template-content',
        content: 'Protected template content',
      },
      {
        type: 'text',
        url: '/docs/customization/premium-example#protected-template-content',
        content: "This page is the template's working content-gating example.",
      },
      {
        type: 'text',
        url: '/docs/customization/gating#how-it-works',
        content: 'Public gating documentation',
      },
    ];

    expect(
      omitGatedSearchResults(
        results,
        new Set(['/docs/customization/premium-example']),
      ),
    ).toEqual([results[3]]);
  });

  test('leaves malformed upstream payloads unchanged', () => {
    const payload = { error: 'unexpected search response' };
    expect(omitGatedSearchResults(payload, new Set())).toBe(payload);
  });

  test('removes results for a page gated only by a folder prefix', () => {
    const pages = [
      {
        slugs: ['premium', 'guide'],
        url: '/docs/premium/guide',
      },
      {
        slugs: ['public', 'guide'],
        url: '/docs/public/guide',
      },
    ];
    const configuredPaths = [['premium']];
    const gatedPageUrls = new Set(
      pages
        .filter((page) => isSlugInGatedPath(page.slugs, configuredPaths))
        .map((page) => page.url),
    );
    const results = [
      {
        type: 'heading',
        url: '/docs/premium/guide#private-heading',
        content: 'Private heading',
      },
      {
        type: 'text',
        url: '/docs/premium/guide#private-heading',
        content: 'Private folder-gated content',
      },
      {
        type: 'text',
        url: '/docs/public/guide#public-heading',
        content: 'Public content',
      },
    ];

    expect(omitGatedSearchResults(results, gatedPageUrls)).toEqual([
      results[2],
    ]);
  });
});
