import '@tanstack/react-start/server-only';

import { getBlogPages } from '@/lib/blog-source';
import { getChangelogPages } from '@/lib/changelog-source';

export function getLandingSummaries() {
  return {
    posts: [...getBlogPages()]
      .sort((first, second) => new Date(second.data.date).getTime() - new Date(first.data.date).getTime())
      .slice(0, 3)
      .map(({ url, slugs, data: { title, date } }) => ({ url, slugs, data: { title, date } })),
    changes: getChangelogPages().slice(0, 4)
      .map(({ path, slugs, data: { title, description, date } }) => ({ path, slugs, data: { title, description, date } })),
  };
}
