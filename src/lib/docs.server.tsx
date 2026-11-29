import '@tanstack/react-start/server-only';

import { notFound } from '@tanstack/react-router';
import { renderServerComponent } from '@tanstack/react-start/rsc';
import { setResponseHeader } from '@tanstack/react-start/server';
import type * as PageTree from 'fumadocs-core/page-tree';
import type { ReactNode } from 'react';

import { getMDXComponents } from '../../mdx-components';
import { getUserPurchaseStatus } from '@/lib/auth/server';
import { isPageGated } from '@/lib/gating';
import { source } from '@/lib/source';

// Page-tree labels/icons are React nodes. Preserve them through the same native
// RSC transport as MDX; the non-RSC HTML serializer requires react-dom/server.
async function renderLabel(node: ReactNode) {
  return typeof node === 'string' || node == null
    ? node : renderServerComponent(<>{node}</>);
}

type Rendered<T> = {
  [Key in keyof T]: Key extends 'name' | 'icon' | 'description'
    ? Awaited<ReturnType<typeof renderLabel>>
    : Key extends 'index' ? Rendered<PageTree.Item> | undefined
    : Key extends 'children' ? RenderedNode[]
    : Key extends 'fallback' ? Rendered<PageTree.Root> | undefined : T[Key];
};
type RenderedNode = Rendered<PageTree.Item> | Rendered<PageTree.Folder> | Rendered<PageTree.Separator>;

async function renderPageTree(tree: PageTree.Root): Promise<Rendered<PageTree.Root>> {
  async function visit(node: PageTree.Node): Promise<RenderedNode> {
    const name = await renderLabel(node.name);
    const icon = 'icon' in node && node.icon
      ? await renderLabel(node.icon) : undefined;
    const description = 'description' in node ? await renderLabel(node.description) : undefined;
    if (node.type === 'folder') {
      return { ...node, name, icon, description,
        index: node.index ? await visit(node.index) as Rendered<PageTree.Item> : undefined,
        children: await Promise.all(node.children.map(visit)),
      };
    }
    if (node.type === 'separator') return { ...node, name, icon };
    return { ...node, name, icon, description };
  }
  return { ...tree,
    name: await renderLabel(tree.name),
    fallback: tree.fallback ? await renderPageTree(tree.fallback) : undefined,
    children: await Promise.all(tree.children.map(visit)),
  };
}

export async function renderDoc(slug: string[]) {
  const page = source.getPage(slug);
  if (!page) throw notFound({ data: { pageTree: await renderPageTree(source.pageTree) } });
  const gated = isPageGated(slug);
  const hasPurchase = gated && (await getUserPurchaseStatus())?.hasPurchase;
  const showPaywall = gated && !hasPurchase;
  if (gated) setResponseHeader('Cache-Control', 'private, no-store');
  const Content = page.data.body;
  return {
    title: page.data.title,
    url: page.url,
    description: page.data.description,
    gated,
    showPaywall,
    pageTree: await renderPageTree(source.pageTree),
    toc: showPaywall ? [] : await Promise.all(page.data.toc.map(async (item) => ({
      ...item,
      title: await renderLabel(item.title),
    }))),
    content: showPaywall ? null : await renderServerComponent(<Content components={getMDXComponents()} />),
  };
}
