# Internationalization example

This folder is the single editable source for CoreMVP's isolated English/French internationalization showcase. It demonstrates translated interface copy, locale-aware formatting, and locale-owned MDX without changing the template's normal application routes.

The example is disabled in customer checkouts by default:

```json
{
  "enabled": false,
  "defaultLocale": "en",
  "locales": ["en", "fr"]
}
```

## Enable the example locally

Run the supported template workflow:

```bash
./coremvp feature enable i18n
bunx supabase start
./coremvp env sync
bun run dev
```

Then open `/i18n` and run the focused proof in another terminal:

```bash
./coremvp e2e i18n
```

Activation changes only `config.json`. It does not translate the real landing page, pricing page, dashboard, Docs, or Blog, and it does not add global locale routing or middleware.

## Edit the example

- Interface copy: `messages/en.json` and `messages/fr.json`
- Documentation prose: `content/en/documentation.mdx` and `content/fr/documentation.mdx`
- Shared example chrome and selector: `components/`
- Purpose-built example pages: `pages/`
- Route parsing and rendering API: `showcase-router.tsx`

Keep message keys aligned across both catalogs. Locale selection may change presentation, but it must not change a stored value, USD currency, Stripe price, tax behavior, authentication, access, or customer data.

When adopting the pattern in your product, start with one page you own. Reuse the message and formatting approach deliberately instead of moving the entire application under a locale route.
