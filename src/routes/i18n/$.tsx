import { createFileRoute, notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { I18nShowcase } from '../../../examples/i18n/showcase-router';
import { parseI18nShowcaseSegments } from '../../../examples/i18n/config';
import { createNoIndexMetadata } from '@/lib/seo';

const getShowcase = createServerFn({ method: 'GET' })
  .validator(z.array(z.string()))
  .handler(async ({ data }) => {
    const { getValidatedI18nShowcaseConfig } = await import('../../../examples/i18n/validation');
    const config = getValidatedI18nShowcaseConfig();
    const location = parseI18nShowcaseSegments(data);
    if (!config || (!config.enabled && process.env.COREMVP_I18N_SHOWCASE !== 'true')
      || !location || !config.locales.includes(location.locale)) throw notFound();
    return location;
  });

export const Route = createFileRoute('/i18n/$')({
  loader: ({ params }) => getShowcase({ data: (params._splat ?? '').split('/').filter(Boolean) }),
  head: () => createNoIndexMetadata('Internationalization example', 'An isolated English and French internationalization example.'),
  component: function I18nShowcasePage() { return <I18nShowcase {...Route.useLoaderData()} />; },
});
