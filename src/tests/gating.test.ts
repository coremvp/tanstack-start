import { expect, test } from 'bun:test';

test('folder gating follows the canonical page selected by the content source', () => {
  // Isolate the source dependency from other tests' route-level module mocks.
  const probe = `
    import { mock } from 'bun:test';
    import { loader } from 'fumadocs-core/source';
    const source = loader({ baseUrl: '/docs', source: { files: [
      { type: 'page', path: 'restricted/guide.mdx', data: { title: 'Restricted' } },
      { type: 'page', path: 'public/guide.mdx', data: { title: 'Public' } },
      { type: 'page', path: 'public/private.mdx', data: { title: 'Private', gated: true } },
    ] } });
    mock.module('./src/lib/source.ts', () => ({ source }));
    const { isPageGated } = await import('./src/lib/gating.ts');
    const configured = [['restricted']];
    const encoded = ['%72estricted', 'guide'];
    console.log(JSON.stringify({
      selectedSlugs: source.getPage(encoded)?.slugs,
      canonical: isPageGated(['restricted', 'guide'], configured),
      encoded: isPageGated(encoded, configured),
      public: isPageGated(['public', 'guide'], configured),
      frontmatter: isPageGated(['public', 'private'], configured),
      unresolvedPrefix: isPageGated(['restricted', 'missing'], configured),
      empty: isPageGated(undefined, configured),
    }));
  `;
  const result = Bun.spawnSync([process.execPath, '--no-env-file', '-e', probe], {
    cwd: process.cwd(), timeout: 20_000,
    env: { PATH: process.env.PATH },
  });
  expect(result.exitCode).toBe(0);
  const decision = JSON.parse(result.stdout.toString());
  expect(decision.selectedSlugs).toEqual(['restricted', 'guide']);
  expect(decision.canonical).toBe(true);
  expect(decision.encoded).toBe(true);
  expect(decision.public).toBe(false);
  expect(decision.frontmatter).toBe(true);
  expect(decision.unresolvedPrefix).toBe(true);
  expect(decision.empty).toBe(false);
});
