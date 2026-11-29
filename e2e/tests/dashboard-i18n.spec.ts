import { expect, test, type BrowserContext, type Page } from "@playwright/test";

import { fetchUserStatus, signIn } from "../utils/auth";
import {
  createConfirmedLocalUser,
  cleanupLocalAuthUser,
} from "../utils/local-fixtures";
import { localCleanup } from "../utils/local-cleanup";

const registerCleanup = localCleanup(test);

const localeCookie = "coremvp_dashboard_locale";
const dashboard = '[data-slot="sidebar-wrapper"]';
const languageErrors =
  /IntlError|MISSING_MESSAGE|INVALID_MESSAGE|INSUFFICIENT_PATH|FORMATTING_ERROR|INVALID_KEY|MISSING_FORMAT|ENVIRONMENT_FALLBACK/i;

function recordLanguageErrors(page: Page, errors: string[]) {
  page.on("console", (message) => {
    if (languageErrors.test(message.text())) errors.push(message.text());
  });
  page.on("pageerror", (error) => {
    if (languageErrors.test(error.message)) errors.push(error.message);
  });
}

async function expectLocale(page: Page, locale: "en" | "fr") {
  await expect(page.locator(dashboard)).toHaveAttribute("lang", locale);
  await expect(
    page.getByRole("button", {
      name: locale === "fr" ? "Langue" : "Language",
      exact: true,
    }),
  ).toBeEnabled();
}

async function selectFrench(page: Page) {
  await page.getByRole("button", { name: "Language", exact: true }).click();
  await page
    .getByRole("menuitemradio", { name: "Français", exact: true })
    .click();
  await expectLocale(page, "fr");
}

async function addLocaleCookie(
  context: BrowserContext,
  origin: string,
  value: string,
) {
  await context.addCookies([
    { name: localeCookie, value, url: origin, httpOnly: true, sameSite: "Lax" },
  ]);
}

async function accessTruth(page: Page) {
  const status = await fetchUserStatus(page);
  expect(status.ok).toBe(true);
  expect(status.body.authenticated).toBe(true);
  return {
    authenticated: status.body.authenticated,
    hasActiveSubscription: status.body.hasActiveSubscription,
    hasLifetimePurchase: status.body.hasLifetimePurchase,
    hasPurchase: status.body.hasPurchase,
    data: status.body.data,
  };
}

test("saves dashboard language without changing the page, draft, session, or access", async ({
  browser,
}, testInfo) => {
  test.setTimeout(240_000);
  const baseURL = String(testInfo.project.use.baseURL);
  const origin = new URL(baseURL).origin;
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const user = {
    email: `dashboard-language-${runId}@example.test`,
    password: "DashboardLanguage123!",
  };
  const contexts: BrowserContext[] = [];
  const errors: string[] = [];
  const userIds: string[] = [];

  registerCleanup(async () => {
    const contextClosures = await Promise.allSettled(
      contexts.map((context) => context.close()),
    );
    for (const userId of userIds) await cleanupLocalAuthUser(userId, user.email);
    const failedClose = contextClosures.find(
      (result) => result.status === "rejected",
    );
    if (failedClose?.status === "rejected") throw failedClose.reason;
  });

  userIds.push((await createConfirmedLocalUser(user.email, user.password)).id);
  const french = await browser.newContext({ baseURL });
  const english = await browser.newContext({ baseURL });
  contexts.push(french, english);
  const frenchPage = await french.newPage();
  const englishPage = await english.newPage();
  recordLanguageErrors(frenchPage, errors);
  recordLanguageErrors(englishPage, errors);
  await signIn(frenchPage, user);
  await signIn(englishPage, user);
  await expectLocale(frenchPage, "en");
  await expectLocale(englishPage, "en");
  const initialAccess = await accessTruth(frenchPage);

  await frenchPage.goto("/dashboard/account?view=profile");
  const draftName = `Unsaved language draft ${runId}`;
  await frenchPage.getByLabel("Name", { exact: true }).fill(draftName);
  await selectFrench(frenchPage);
  await expect(frenchPage).toHaveURL(
    `${origin}/dashboard/account?view=profile`,
  );
  await expect(frenchPage.getByLabel("Nom", { exact: true })).toHaveValue(
    draftName,
  );
  await expect(
    frenchPage.getByRole("heading", { name: "Compte", exact: true }),
  ).toBeVisible();

  await test.step("French native email validation never submits invalid data", async () => {
    let emailWrites = 0;
    frenchPage.on("request", (request) => {
      if (
        request.method() === "POST" &&
        new URL(request.url()).pathname === "/api/auth/email/update"
      )
        emailWrites++;
    });
    const email = frenchPage.getByLabel("E-mail", { exact: true });
    for (const [value, expected] of [
      ["", "Saisissez votre adresse e-mail."],
      ["invalid-email", "Saisissez une adresse e-mail valide."],
    ]) {
      await email.fill(value);
      await frenchPage
        .getByRole("button", { name: "Mettre à jour l’e-mail", exact: true })
        .click();
      expect(
        await email.evaluate(
          (input: HTMLInputElement) => input.validationMessage,
        ),
      ).toBe(expected);
    }
    await email.fill(user.email);
    expect(emailWrites).toBe(0);
  });

  await test.step("French picture picker opens and rejects unsupported files locally", async () => {
    await expect(
      frenchPage.getByText("Aucun fichier sélectionné", { exact: true }),
    ).toBeVisible();
    const pickerEvent = frenchPage.waitForEvent("filechooser");
    await frenchPage
      .getByRole("button", { name: "Choisir un fichier", exact: true })
      .click();
    const picker = await pickerEvent;
    await picker.setFiles({
      name: "unsupported.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("Disposable local unsupported-picture fixture"),
    });
    await expect(
      frenchPage
        .getByRole("alert")
        .getByText("Choisissez une photo au format PNG ou JPEG.", {
          exact: true,
        }),
    ).toBeVisible();
    await expect(
      frenchPage.getByText("Aucun fichier sélectionné", { exact: true }),
    ).toBeVisible();
  });

  const cookie = (await french.cookies(origin)).find(
    (item) => item.name === localeCookie,
  );
  expect(cookie).toMatchObject({
    value: "fr",
    httpOnly: true,
    sameSite: "Lax",
    path: "/",
  });
  expect(
    await frenchPage.evaluate(() =>
      document.cookie.includes("coremvp_dashboard_locale="),
    ),
  ).toBe(false);
  expect(await accessTruth(frenchPage)).toEqual(initialAccess);

  await frenchPage.reload();
  await expectLocale(frenchPage, "fr");
  await expect(frenchPage).toHaveURL(
    `${origin}/dashboard/account?view=profile`,
  );
  await expect(
    frenchPage.getByRole("heading", { name: "Compte", exact: true }),
  ).toBeVisible();
  // Reload discards the unsaved draft; switching language must not save a profile field.
  await expect(frenchPage.getByLabel("Nom", { exact: true })).not.toHaveValue(
    draftName,
  );

  await frenchPage.getByRole("link", { name: "Projets", exact: true }).click();
  await expect(frenchPage).toHaveURL(`${origin}/dashboard/projects`);
  await expect(
    frenchPage.locator("header").getByText("Projets", { exact: true }),
  ).toBeVisible();
  await expectLocale(frenchPage, "fr");
  for (const path of [
    "/dashboard/billing",
    "/dashboard/organizations",
    "/dashboard/account",
  ]) {
    await test.step(`French actual dashboard: ${path}`, async () => {
      const response = await frenchPage.goto(path);
      expect(response?.status()).toBe(200);
      await expectLocale(frenchPage, "fr");
    });
  }

  // The response is read before hydration: the server uses the same request locale.
  const [frenchHtmlResponse, englishHtmlResponse] = await Promise.all([
    french.request.get("/dashboard/account", {
      headers: { Accept: "text/html" },
    }),
    english.request.get("/dashboard/account", {
      headers: { Accept: "text/html" },
    }),
  ]);
  expect(frenchHtmlResponse.status()).toBe(200);
  expect(englishHtmlResponse.status()).toBe(200);
  const [frenchHtml, englishHtml] = await Promise.all([
    frenchHtmlResponse.text(),
    englishHtmlResponse.text(),
  ]);
  expect(frenchHtml).toMatch(/<title>Tableau de bord/);
  expect(englishHtml).toMatch(/<title>Dashboard/);
  const frenchDescription = frenchHtml.match(
    /<meta\b[^>]*name="description"[^>]*>/,
  )?.[0];
  expect(frenchDescription).toContain("Gérez votre compte");
  expect(frenchHtml).toMatch(
    /data-slot="sidebar-wrapper"[^>]*lang="fr"|lang="fr"[^>]*data-slot="sidebar-wrapper"/,
  );

  await Promise.all([
    frenchPage.goto("/dashboard/account"),
    englishPage.goto("/dashboard/account"),
  ]);
  await expectLocale(frenchPage, "fr");
  await expectLocale(englishPage, "en");
  await expect(
    frenchPage.getByRole("heading", { name: "Compte", exact: true }),
  ).toBeVisible();
  await expect(
    englishPage.getByRole("heading", { name: "Account", exact: true }),
  ).toBeVisible();
  expect(await accessTruth(frenchPage)).toEqual(initialAccess);
  expect(await accessTruth(englishPage)).toEqual(initialAccess);

  await expect(
    frenchPage.locator("header").getByRole("link", {
      name: "Voir les composants",
      exact: true,
    }),
  ).toBeVisible();

  await addLocaleCookie(english, origin, "unsupported");
  await englishPage.reload();
  await expectLocale(englishPage, "en");

  const anonymous = await browser.newContext({ baseURL });
  contexts.push(anonymous);
  await addLocaleCookie(anonymous, origin, "fr");
  const anonymousPage = await anonymous.newPage();
  await anonymousPage.goto("/dashboard");
  await expect(anonymousPage).toHaveURL(`${origin}/signin`);
  await expect(
    anonymousPage.getByLabel("Email", { exact: true }),
  ).toBeVisible();
  expect(
    errors,
    "Dashboard translations must not emit missing/invalid-message errors",
  ).toEqual([]);
});

test("dashboard example routes render both catalogs without missing-message errors", async ({
  browser,
}, testInfo) => {
  test.setTimeout(180_000);
  const baseURL = String(testInfo.project.use.baseURL);
  const origin = new URL(baseURL).origin;
  const errors: string[] = [];
  const routes = [
    "",
    "/account",
    "/activity",
    "/analytics",
    "/billing",
    "/organizations",
    "/onboarding",
    "/projects",
    "/records",
    "/settings",
    "/states",
  ];
  for (const locale of ["en", "fr"] as const) {
    const context = await browser.newContext({ baseURL });
    try {
      if (locale === "fr") await addLocaleCookie(context, origin, "fr");
      const page = await context.newPage();
      recordLanguageErrors(page, errors);
      for (const route of routes) {
        await test.step(`${locale}: /demo/dashboard${route}`, async () => {
          const response = await page.goto(`/demo/dashboard${route}`);
          expect(response?.status()).toBe(200);
          await expectLocale(page, locale);
          if (route === "/settings" && locale === "fr") {
            const email = page.getByLabel("E-mail d’assistance", {
              exact: true,
            });
            const previous = await email.inputValue();
            await email.fill("invalid-email");
            await page
              .getByRole("button", {
                name: "Enregistrer les modifications",
                exact: true,
              })
              .click();
            expect(
              await email.evaluate(
                (input: HTMLInputElement) => input.validationMessage,
              ),
            ).toBe("Saisissez une adresse e-mail d’assistance valide.");
            await email.fill(previous);
          }
        });
      }
      await expect(
        page.locator("header").getByRole("link", {
          name: locale === "fr" ? "Se connecter" : "Sign in",
          exact: true,
        }),
      ).toBeVisible();
    } finally {
      await context.close();
    }
  }
  expect(
    errors,
    "Both dashboard catalogs must cover rendered example routes",
  ).toEqual([]);
});
