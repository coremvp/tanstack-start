import { afterAll, beforeEach, describe, expect, mock, test } from "bun:test";
import { Hono } from "hono";
import {
  FileError,
  MAX_FILE_BYTES,
  safeFilename,
  validateFile,
  validateFileKey,
} from "@/services/files/validation";

describe("private file input", () => {
  test("object keys cannot carry caller paths or an unsafe attachment name", () => {
    const key = `${crypto.randomUUID()}--${safeFilename('../../tax "report"\r\n.pdf')}`;
    expect(validateFileKey(key)).toBe(key);
    for (const unsafe of [
      "avatar",
      "../avatar",
      `${crypto.randomUUID()}--.hidden`,
      `${crypto.randomUUID()}--report/path.pdf`,
      `${crypto.randomUUID()}--report\r\n.pdf`,
    ]) {
      expect(() => validateFileKey(unsafe)).toThrow(FileError);
    }
  });
  test("limits and types fail before upload, including mislabeled active content", async () => {
    const pdf = new Blob(["%PDF-1.4 report"], { type: "application/pdf" });
    await validateFile(pdf, false);
    await expect(validateFile(pdf, true)).rejects.toThrow(FileError);
    await expect(
      validateFile(new Blob([], { type: "image/png" }), true),
    ).rejects.toThrow(FileError);
    await expect(
      validateFile(
        new Blob([new Uint8Array(MAX_FILE_BYTES + 1)], {
          type: "application/pdf",
        }),
        false,
      ),
    ).rejects.toMatchObject({ status: 413 });
    await expect(
      validateFile(new Blob(["<svg/>"], { type: "image/png" }), true),
    ).rejects.toMatchObject({ status: 415 });
    const boundary = new Uint8Array(MAX_FILE_BYTES);
    boundary.set([37, 80, 68, 70, 45]);
    await validateFile(
      new Blob([boundary], { type: "application/pdf" }),
      false,
    );
  });
});

mock.module('@tanstack/react-start/server-only', () => ({}));

const userId = "00000000-0000-4000-8000-000000000001";
const fileKey = "00000000-0000-4000-8000-000000000002--report.pdf";
const pdf = new Blob(["%PDF-1.4 private report"], { type: "application/pdf" });
const origin = "https://app.example.test";
const originalAppUrl = process.env.NEXT_PUBLIC_APP_URL;
let authenticated = true;
let anonymous = false;
let failure: { code?: string; statusCode?: string } | null = null;
let bytes: Blob | null = pdf;
let removed = true;

const upload = mock(async (...args: [string, File, unknown]) => {
  void args;
  return { data: null, error: failure };
});
const download = mock(async (...args: [string, unknown, unknown]) => {
  void args;
  return { data: bytes, error: failure };
});
const remove = mock(async (paths: string[]) => ({
  data: removed ? paths.map((name) => ({ name })) : [],
  error: failure,
}));
const from = mock((bucket: string) => {
  void bucket;
  return { upload, download, remove };
});
mock.module("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      getUser: async () => ({
        data: {
          user: authenticated ? { id: userId, is_anonymous: anonymous } : null,
        },
        error: null,
      }),
    },
    storage: { from },
  }),
}));
const { fileRoutes } = await import("@/api/routes/files");
const app = new Hono().basePath("/api").route("/files", fileRoutes);

beforeEach(() => {
  process.env.NEXT_PUBLIC_APP_URL = origin;
  authenticated = true;
  anonymous = false;
  failure = null;
  bytes = pdf;
  removed = true;
  upload.mockClear();
  download.mockClear();
  remove.mockClear();
  from.mockClear();
});
afterAll(() => {
  if (originalAppUrl === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = originalAppUrl;
});

const request = (
  path: string,
  method = "GET",
  body?: FormData,
  requestOrigin: string | null = origin,
) =>
  app.request(
    new Request(`${origin}/api/files${path}`, {
      method,
      body,
      headers: requestOrigin ? { origin: requestOrigin } : {},
    }),
  );
const form = (
  file = new File([pdf], "report.pdf", { type: "application/pdf" }),
) => {
  const result = new FormData();
  result.append("file", file);
  return result;
};

describe("private file routes and service", () => {
  test("missing and anonymous sessions fail before Storage access", async () => {
    authenticated = false;
    expect((await request("/avatar")).status).toBe(401);
    expect((await request("/avatar", "DELETE")).status).toBe(401);
    authenticated = true;
    anonymous = true;
    expect((await request("", "POST", form())).status).toBe(401);
    expect((await request("/avatar", "DELETE")).status).toBe(401);
    expect(from).not.toHaveBeenCalled();
  });
  test("mutations reject foreign or missing origins and JSON uploads", async () => {
    for (const requestOrigin of [null, "https://foreign.example"]) {
      expect((await request("", "POST", form(), requestOrigin)).status).toBe(
        403,
      );
      expect(
        (await request(`/${fileKey}`, "DELETE", undefined, requestOrigin))
          .status,
      ).toBe(403);
    }
    const response = await app.request(`${origin}/api/files`, {
      method: "POST",
      headers: { origin, "content-type": "application/json" },
      body: "{}",
    });
    expect(response.status).toBe(415);
    for (const method of ["POST", "DELETE"]) {
      expect((await app.request(`${origin}/api/files/avatar`, {
        method,
        headers: { origin, "sec-fetch-site": "cross-site" },
      })).status).toBe(403);
    }
    expect(from).not.toHaveBeenCalled();
  });
  test("file and multipart request size limits reject before the writer", async () => {
    for (const size of [MAX_FILE_BYTES + 1, MAX_FILE_BYTES + 64 * 1024 + 1]) {
      const oversized = new Uint8Array(size);
      oversized.set([37, 80, 68, 70, 45]);
      const response = await request("", "POST", form(
        new File([oversized], "large.pdf", { type: "application/pdf" }),
      ));
      expect(response.status).toBe(413);
    }
    expect(upload).not.toHaveBeenCalled();
  });
  test("general uploads generate an owner path and never enable overwrite", async () => {
    const response = await request("", "POST", form());
    expect(response.status).toBe(201);
    const result = await response.json();
    expect(validateFileKey(result.data.fileKey)).toBe(result.data.fileKey);
    expect(from).toHaveBeenCalledWith("user-files");
    expect(upload.mock.calls[0][0]).toBe(
      `${userId}/files/${result.data.fileKey}`,
    );
    expect(upload.mock.calls[0][2]).toMatchObject({
      upsert: false,
      contentType: "application/pdf",
      cacheControl: "0",
    });
  });
  test("pictures use the fixed verified-user path and raster-only replacement", async () => {
    const picture = new File(
      [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10])],
      "picture.png",
      { type: "image/png" },
    );
    expect((await request("/avatar", "POST", form(picture))).status).toBe(200);
    expect(upload.mock.calls[0][0]).toBe(`${userId}/avatar`);
    expect(upload.mock.calls[0][2]).toMatchObject({
      upsert: true,
      contentType: "image/png",
    });
    expect((await request("/avatar", "POST", form())).status).toBe(415);
    expect(upload).toHaveBeenCalledTimes(1);
  });
  test("malformed multipart and unsupported files cannot reach the writer", async () => {
    const duplicate = form();
    duplicate.append(
      "file",
      new File([pdf], "second.pdf", { type: "application/pdf" }),
    );
    expect((await request("", "POST", duplicate)).status).toBe(400);
    expect((await request("", "POST", new FormData())).status).toBe(400);
    expect(
      (
        await request(
          "",
          "POST",
          form(new File(["hello"], "bad.txt", { type: "text/plain" })),
        )
      ).status,
    ).toBe(415);
    expect(upload).not.toHaveBeenCalled();
  });
  test("download returns exact owner bytes with private attachment headers", async () => {
    const response = await request(`/${fileKey}`);
    expect(response.status).toBe(200);
    expect(await response.text()).toBe(await pdf.text());
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="report.pdf"',
    );
    expect(download.mock.calls[0][0]).toBe(`${userId}/files/${fileKey}`);
    expect(download.mock.calls[0][2]).toMatchObject({ cache: "no-store" });
  });
  test("avatar reads stay inline and use a fresh provider cache nonce", async () => {
    bytes = new Blob([new Uint8Array([255, 216, 255, 217])], {
      type: "image/jpeg",
    });
    const first = await request("/avatar");
    const second = await request("/avatar");
    expect(first.status).toBe(200);
    expect(second.headers.get("content-disposition")).toBe("inline");
    expect(download.mock.calls[0][0]).toBe(`${userId}/avatar`);
    expect(download.mock.calls[0][1]).not.toEqual(download.mock.calls[1][1]);
  });
  test("caller paths are rejected and deletes require a real removed object", async () => {
    expect((await request(`/foreign-user%2Ffiles%2F${fileKey}`)).status).toBe(
      400,
    );
    expect(download).not.toHaveBeenCalled();
    expect((await request(`/${fileKey}`, "DELETE")).status).toBe(200);
    expect(remove).toHaveBeenCalledWith([`${userId}/files/${fileKey}`]);
    removed = false;
    expect((await request(`/${fileKey}`, "DELETE")).status).toBe(404);
  });
  test("missing objects, denied access, and provider failures never report success", async () => {
    for (const [code, status] of [
      ["NoSuchKey", 404],
      ["AccessDenied", 403],
      ["NoSuchBucket", 503],
      ["InternalError", 503],
    ] as const) {
      failure = { code };
      expect((await request(`/${fileKey}`)).status).toBe(status);
      expect((await request("", "POST", form())).status).toBe(status);
      expect((await request(`/${fileKey}`, "DELETE")).status).toBe(status);
    }
    failure = null;
    bytes = null;
    expect((await request(`/${fileKey}`)).status).toBe(503);
  });
});

const { saveProfilePicture, validatePictureSelection } = await import(
  "@/hooks/use-account-picture"
);

describe("profile picture client mutations", () => {
  const picture = () =>
    new File([new Uint8Array([255, 216, 255, 217])], "picture.jpg", {
      type: "image/jpeg",
    });
  test("validates selected images locally before upload", async () => {
    await validatePictureSelection(picture());
    await expect(
      validatePictureSelection(
        new File([pdf], "file.pdf", { type: "application/pdf" }),
      ),
    ).rejects.toMatchObject({ status: 415 });
    await expect(
      validatePictureSelection(
        new File([new Uint8Array(MAX_FILE_BYTES + 1)], "large.jpg", {
          type: "image/jpeg",
        }),
      ),
    ).rejects.toMatchObject({ status: 413 });
  });
  test("confirmed save returns original bytes with one POST and no follow-up read", async () => {
    const send = mock(async (...args: [string, RequestInit]) => {
      void args;
      return Response.json({ ok: true });
    });
    const file = picture();
    expect(await saveProfilePicture(file, send)).toBe(file);
    expect(send).toHaveBeenCalledTimes(1);
    const [url, options] = send.mock.calls[0];
    expect(url).toBe("/api/files/avatar");
    expect(options.method).toBe("POST");
    const submitted = (options.body as FormData).get("file") as File;
    expect(submitted).toBeInstanceOf(File);
    expect(submitted.type).toBe(file.type);
    expect(await submitted.arrayBuffer()).toEqual(await file.arrayBuffer());
  });
  test("confirmed removal returns an empty cache value with one DELETE", async () => {
    const send = mock(async (...args: [string, RequestInit]) => {
      void args;
      return Response.json({ ok: true });
    });
    expect(await saveProfilePicture(null, send)).toBeNull();
    expect(send).toHaveBeenCalledTimes(1);
    expect(send.mock.calls[0][1].method).toBe("DELETE");
    expect(send.mock.calls[0][1].body).toBeUndefined();
  });
  test("failed mutations never return bytes to cache as saved", async () => {
    const failure = mock(async () =>
      Response.json(
        { ok: false, message: "Storage unavailable" },
        { status: 503 },
      ),
    );
    await expect(saveProfilePicture(picture(), failure)).rejects.toThrow(
      "Storage unavailable",
    );
    await expect(saveProfilePicture(null, failure)).rejects.toThrow(
      "Storage unavailable",
    );
  });
});
