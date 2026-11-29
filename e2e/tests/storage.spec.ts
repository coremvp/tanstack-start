import { expect, test } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { signIn } from "../utils/auth";
import { browserJson } from "../utils/browser-api";
import { localDatabase } from "../utils/local-fixtures";
import { localCleanup } from "../utils/local-cleanup";

const registerCleanup = localCleanup(test);

test.use({ trace: "off", video: "off" });

test("native local Storage preserves drafts and confirms picture and private-file deletion", async ({
  page,
  request,
}, testInfo) => {
  const origin = new URL(String(testInfo.project.use.baseURL)).origin;
  if (!["localhost", "127.0.0.1"].includes(new URL(origin).hostname))
    throw new Error("Storage proof requires the local dev app.");
  const user = {
    email: `storage-${randomUUID()}@example.test`,
    password: `Local-${randomUUID()}!`,
  };
  const sql = localDatabase();
  let userId = "",
    organizationId = "",
    fileKey = "";
  let signupSucceeded = false;
  registerCleanup(async () => {
    try {
      if (userId && organizationId) {
        const paths = [
          `${userId}/avatar`,
          ...(fileKey ? [`${userId}/files/${fileKey}`] : []),
        ];
        const cleanup = await page.evaluate(async (paths) => {
          // The shipped same-user browser client keeps Storage authorization real.
          const modulePath = "/src/lib/supabase/client.ts";
          const { createClient } = await import(/* @vite-ignore */ modulePath);
          const { error } = await createClient()
            .storage.from("user-files")
            .remove(paths);
          return { ok: !error };
        }, paths);
        expect(cleanup.ok).toBe(true);
        expect(
          (await page.request.get(`${origin}/api/files/avatar`)).status(),
        ).toBe(404);
        if (fileKey)
          expect(
            (
              await page.request.get(
                `${origin}/api/files/${encodeURIComponent(fileKey)}`,
              )
            ).status(),
          ).toBe(404);
        expect(
          (await browserJson(page, "/api/auth/sign-out", { method: "POST" }))
            .status,
        ).toBe(200);
        await sql.begin(async (transaction) => {
          const users =
            await transaction`select id from auth.users where id=${userId} and email=${user.email}`;
          const organizations =
            await transaction`select id from public.organizations where id=${organizationId} and owner_user_id=${userId} and kind='personal'`;
          if (users.length !== 1 || organizations.length !== 1)
            throw new Error(
              "Exact disposable identity guard failed; retain records.",
            );
          await transaction`delete from public.organizations where id=${organizationId} and owner_user_id=${userId}`;
          await transaction`delete from public.users where id=${userId}`;
          await transaction`delete from auth.users where id=${userId} and email=${user.email}`;
        });
        expect(await sql`select id from auth.users where id=${userId}`).toEqual(
          [],
        );
        expect(
          await sql`select id from public.organizations where id=${organizationId}`,
        ).toEqual([]);
        await testInfo.attach("cleanup", {
          body: JSON.stringify({
            userId,
            organizationId,
            fileKey,
            objectsAbsent: true,
            signedOut: true,
            identityAndOrganizationAbsent: true,
          }),
          contentType: "application/json",
        });
      } else if (signupSucceeded) {
        await testInfo.attach("retained-records", {
          body: JSON.stringify({
            email: user.email,
            userId,
            organizationId,
            reason:
              "Public signup succeeded but exact cleanup identity was not discovered; no broad deletion attempted.",
          }),
          contentType: "application/json",
        });
        throw new Error(
          "Disposable signup may remain; exact cleanup IDs unavailable. See retained-records.",
        );
      }
    } catch (error) {
      await testInfo.attach("cleanup-incomplete", {
        body: JSON.stringify({
          email: user.email,
          userId,
          organizationId,
          fileKey,
          reason: "Cleanup failed; retain exact owned IDs for follow-up.",
        }),
        contentType: "application/json",
      });
      throw error;
    } finally {
      await sql.end();
    }
  });

  await page.goto("/signin");
  await expect(page.getByLabel("Email", { exact: true })).toBeEditable();
  const signup = await request.post(`${origin}/api/auth/sign-up`, {
    headers: { Origin: origin },
    data: user,
  });
  signupSucceeded = signup.status() === 200;
  expect(signup.status()).toBe(200);
  expect((await signup.json()).ok).toBe(true);
  await signIn(page, user);
  const organizations = await browserJson(page, "/api/organizations");
  const personal = organizations.body.data.find(
    (item: { kind: string }) => item.kind === "personal",
  );
  userId = personal.ownerUserId;
  organizationId = personal.id;
  await testInfo.attach("owned-records", {
    body: JSON.stringify({ email: user.email, userId, organizationId }),
    contentType: "application/json",
  });
  await page.getByRole("link", { name: "Account", exact: true }).click();
  const card = page
    .locator('[data-slot="card"]')
    .filter({ has: page.locator("#account-picture-form") });
  const save = page.getByRole("button", {
    name: "Save profile picture",
    exact: true,
  });
  const remove = page.getByRole("button", {
    name: "Remove picture",
    exact: true,
  });
  const fixtures = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 24;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#25975b";
    context.fillRect(0, 0, 24, 24);
    const png = canvas.toDataURL("image/png");
    context.fillStyle = "#d58d2d";
    context.fillRect(0, 0, 24, 24);
    return { png, jpeg: canvas.toDataURL("image/jpeg", 0.9) };
  });
  const png = Buffer.from(fixtures.png.split(",")[1], "base64");
  const jpeg = Buffer.from(fixtures.jpeg.split(",")[1], "base64");
  for (const [buffer, mimeType] of [
    [png, "image/png"],
    [jpeg, "image/jpeg"],
  ] as const) {
    const chooser = page.waitForEvent("filechooser");
    await page
      .getByRole("button", { name: "Choose a file", exact: true })
      .click();
    await (
      await chooser
    ).setFiles({
      name: mimeType === "image/png" ? "picture.png" : "picture.jpg",
      mimeType,
      buffer,
    });
    await expect(save).toBeEnabled();
    const response = page.waitForResponse(
      (item) =>
        new URL(item.url()).pathname === "/api/files/avatar" &&
        item.request().method() === "POST",
    );
    await save.click();
    expect((await response).status()).toBe(200);
    await expect(save).toBeDisabled();
    const persisted = await page.request.get(`${origin}/api/files/avatar`);
    expect(persisted.status()).toBe(200);
    expect(await persisted.body()).toEqual(buffer);
  }
  await page.reload();
  const avatar = await page.request.get(`${origin}/api/files/avatar`);
  expect(avatar.status()).toBe(200);
  expect(await avatar.body()).toEqual(jpeg);
  await expect(
    card.getByAltText("Your profile picture", { exact: true }),
  ).toBeVisible();
  await remove.click();
  await card.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(save).toBeDisabled();
  expect(
    await (await page.request.get(`${origin}/api/files/avatar`)).body(),
  ).toEqual(jpeg);
  for (const [buffer, mimeType, status] of [
    [Buffer.from("not an image"), "text/plain", 415],
    [Buffer.alloc(4 * 1024 * 1024 + 1), "image/png", 413],
    [Buffer.alloc(4 * 1024 * 1024 + 64 * 1024 + 1), "image/png", 413],
  ] as const) {
    const rejected = await page.request.post(`${origin}/api/files/avatar`, {
      headers: { Origin: origin },
      multipart: { file: { name: "rejected", mimeType, buffer } },
    });
    expect(rejected.status()).toBe(status);
    expect(
      await (await page.request.get(`${origin}/api/files/avatar`)).body(),
    ).toEqual(jpeg);
  }
  await page.screenshot({
    path: testInfo.outputPath("replacement-after-reset.png"),
  });
  await remove.click();
  const deletion = page.waitForResponse(
    (item) =>
      new URL(item.url()).pathname === "/api/files/avatar" &&
      item.request().method() === "DELETE",
  );
  await save.click();
  const deleted = await deletion;
  expect(deleted.status()).toBe(200);
  expect(await deleted.json()).toEqual({ ok: true });
  expect((await page.request.get(`${origin}/api/files/avatar`)).status()).toBe(
    404,
  );
  const settledRead = page.waitForResponse(
    (item) =>
      new URL(item.url()).pathname === "/api/files/avatar" &&
      item.request().method() === "GET",
  );
  await page.reload();
  expect((await settledRead).status()).toBe(404);
  await expect(save).toBeDisabled();
  await expect(remove).toBeDisabled();
  await expect(
    card.getByAltText("Your profile picture", { exact: true }),
  ).not.toBeVisible();
  await expect(card.locator('[data-slot="avatar-fallback"]')).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("removed-after-settled-reload.png"),
  });
  expect(
    (await browserJson(page, "/api/files/avatar", { method: "DELETE" })).status,
  ).toBe(404);

  const pdf = Buffer.from("%PDF-1.4 private file");
  const uploaded = await page.request.post(`${origin}/api/files`, {
    headers: { Origin: origin },
    multipart: {
      file: { name: "report.pdf", mimeType: "application/pdf", buffer: pdf },
    },
  });
  expect(uploaded.status()).toBe(201);
  fileKey = (await uploaded.json()).data.fileKey;
  await testInfo.attach("owned-file", {
    body: JSON.stringify({ userId, fileKey }),
    contentType: "application/json",
  });
  const filePath = `/api/files/${encodeURIComponent(fileKey)}`;
  const read = await page.request.get(`${origin}${filePath}`);
  expect(read.status()).toBe(200);
  expect(await read.body()).toEqual(pdf);
  const removedFile = await browserJson(page, filePath, { method: "DELETE" });
  expect(removedFile.status).toBe(200);
  expect(removedFile.body).toEqual({ ok: true });
  expect((await page.request.get(`${origin}${filePath}`)).status()).toBe(404);
});
