import { expect, test } from "@playwright/test";

test("the checked-in customer default returns 404 for every showcase route", async ({
  request,
}) => {
  for (const path of [
    "/i18n",
    "/i18n/landing",
    "/i18n/fr",
    "/i18n/fr/documentation",
  ]) {
    expect((await request.get(path)).status(), path).toBe(404);
  }

  for (const path of ["/", "/pricing", "/docs", "/blog", "/api/health"]) {
    expect((await request.get(path)).status(), path).toBe(200);
  }
});
