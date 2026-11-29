import { expect, test, type Page } from "@playwright/test";

const showcasePages = [
  {
    page: "overview",
    englishPath: "/i18n",
    frenchPath: "/i18n/fr",
    englishHeading: "See internationalization before adopting it",
    frenchHeading: "Découvrez l’internationalisation avant de l’adopter",
  },
  {
    page: "landing",
    englishPath: "/i18n/landing",
    frenchPath: "/i18n/fr/landing",
    englishHeading: "A calmer way to launch your next SaaS",
    frenchHeading: "Une façon plus sereine de lancer votre prochain SaaS",
  },
  {
    page: "pricing",
    englishPath: "/i18n/pricing",
    frenchPath: "/i18n/fr/pricing",
    englishHeading: "Plans that scale with the work",
    frenchHeading: "Des offres adaptées à votre progression",
  },
  {
    page: "dashboard",
    englishPath: "/i18n/dashboard",
    frenchPath: "/i18n/fr/dashboard",
    englishHeading: "Workspace overview",
    frenchHeading: "Vue d’ensemble de l’espace de travail",
  },
  {
    page: "documentation",
    englishPath: "/i18n/documentation",
    frenchPath: "/i18n/fr/documentation",
    englishHeading: "Locale-owned MDX content",
    frenchHeading: "Contenu MDX propre à chaque langue",
  },
] as const;

const frenchContentSentinels = [
  {
    path: "/i18n/fr",
    texts: ["Activez-le seulement si nécessaire", "Quatre exemples concrets"],
  },
  {
    path: "/i18n/fr/landing",
    texts: [
      "Commencer à construire",
      "Chaque élément important possède un responsable clair",
    ],
  },
  {
    path: "/i18n/fr/pricing",
    texts: ["Le plus populaire", "Choisir l’offre Croissance"],
  },
  {
    path: "/i18n/fr/dashboard",
    texts: ["30 derniers jours", "Offre Croissance activée", "Terminé"],
  },
] as const;

async function expectShowcasePage(
  page: Page,
  path: string,
  locale: "en" | "fr",
  heading: string,
) {
  const response = await page.goto(path);
  expect(response?.status()).toBe(200);
  await expect(page.locator('[data-testid="i18n-page-heading"]')).toHaveText(
    heading,
  );
  await expect(page.locator('[data-testid="i18n-page-heading"]')).toHaveCount(
    1,
  );
  await expect(page.locator(`[lang="${locale}"]`)).not.toHaveCount(0);
}

test("renders complete English and French showcase pages", async ({ page }) => {
  for (const example of showcasePages) {
    await test.step(`${example.page} in English`, () =>
      expectShowcasePage(
        page,
        example.englishPath,
        "en",
        example.englishHeading,
      ));
    await test.step(`${example.page} in French`, () =>
      expectShowcasePage(
        page,
        example.frenchPath,
        "fr",
        example.frenchHeading,
      ));
  }

  for (const example of frenchContentSentinels) {
    await page.goto(example.path);
    for (const text of example.texts) {
      await expect(page.getByText(text, { exact: true }).first()).toBeVisible();
    }
  }

  await page.goto("/i18n/fr/documentation");
  await expect(page.getByTestId("i18n-documentation-content")).toContainText(
    "Ajouter une langue sans réorganiser l’application",
  );
  await expect(
    page.getByTestId("i18n-documentation-content"),
  ).not.toContainText("Add a language without reorganizing your app");
});

test("the accessible language selector preserves the selected page", async ({
  page,
}) => {
  await page.goto("/i18n/pricing");
  const selector = page.getByTestId("i18n-locale-select");
  await expect(selector).toHaveAccessibleName("Choose showcase language");
  await expect(selector).toContainText("English");
  await selector.click();
  await page.getByRole("option", { name: /Français/ }).click();
  await expect(page).toHaveURL(/\/i18n\/fr\/pricing$/);
  await expect(page.getByTestId("i18n-locale-select")).toContainText("Français");

  await page.getByTestId("i18n-locale-select").click();
  await page.getByRole("option", { name: /English/ }).click();
  await expect(page).toHaveURL(/\/i18n\/pricing$/);
});

test("formats business values without changing them", async ({ page }) => {
  await page.goto("/i18n/dashboard");
  const number = page.getByTestId("i18n-formatted-number");
  const date = page.getByTestId("i18n-formatted-date");
  const englishNumber = await number.textContent();
  const englishDate = await date.textContent();
  const rawNumber = await number.getAttribute("data-raw-value");
  const rawDate = await date.getAttribute("data-raw-value");
  expect(rawNumber).toBeTruthy();
  expect(rawDate).toBeTruthy();

  await page.goto("/i18n/fr/dashboard");
  await expect(number).toHaveAttribute("data-raw-value", rawNumber!);
  await expect(date).toHaveAttribute("data-raw-value", rawDate!);
  expect(await number.textContent()).not.toBe(englishNumber);
  expect(await date.textContent()).not.toBe(englishDate);

  await page.goto("/i18n/pricing");
  const currency = page.getByTestId("i18n-formatted-currency");
  const englishCurrency = await currency.textContent();
  const rawCurrency = await currency.getAttribute("data-raw-value");
  expect(rawCurrency).toBeTruthy();
  await expect(currency).toHaveAttribute("data-currency", "USD");

  await page.goto("/i18n/fr/pricing");
  await expect(currency).toHaveAttribute("data-raw-value", rawCurrency!);
  await expect(currency).toHaveAttribute("data-currency", "USD");
  expect(await currency.textContent()).not.toBe(englishCurrency);
});

test("keeps invalid routes, sibling routes, and search metadata bounded", async ({
  page,
  request,
}) => {
  for (const path of [
    "/i18n/en",
    "/i18n/de",
    "/i18n/overview",
    "/i18n/fr/overview",
    "/i18n/fr/pricing/extra",
  ]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }

  for (const path of ["/", "/pricing", "/docs", "/blog", "/api/health"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }

  await page.goto("/");
  await expect(page.getByTestId("i18n-locale-select")).toHaveCount(0);
  await page.goto("/docs");
  await expect(page.getByTestId("i18n-locale-select")).toHaveCount(0);

  await page.goto("/i18n/fr");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex, nofollow/,
  );
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  await expect(page.locator('link[rel="alternate"][hreflang]')).toHaveCount(0);

  const sitemap = await (await request.get("/sitemap.xml")).text();
  const sitemapPaths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    ([, url]) => new URL(url).pathname,
  );
  expect(sitemapPaths.some((path) => path.startsWith("/i18n"))).toBe(false);
  expect(sitemap).not.toContain("hreflang");
});
