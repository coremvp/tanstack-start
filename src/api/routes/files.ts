import { Hono, type Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getBaseUrl } from "@/lib/env";
import {
  deleteFile,
  readFile,
  requireFileActor,
  uploadFile,
} from "@/services/files/service";
import {
  FileError,
  MAX_FILE_BYTES,
  validateFileKey,
} from "@/services/files/validation";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
  Vary: "Cookie",
};

type FileEnv = {
  Variables: { actor: Awaited<ReturnType<typeof requireFileActor>> };
};
export const fileRoutes = new Hono<FileEnv>();
fileRoutes.onError((error, c) => {
  const failure =
    error instanceof FileError
      ? error
      : new FileError("Storage request failed.", 503);
  return c.json(
    { ok: false, message: failure.message },
    failure.status,
    headers,
  );
});

fileRoutes.use("*", async (c, next) => {
  for (const [name, value] of Object.entries(headers)) c.header(name, value);
  try {
    if (c.req.method === "POST" || c.req.method === "DELETE") {
      const origin = c.req.header("origin");
      const referer = c.req.header("referer");
      let requestOrigin: string | null = null;
      try {
        requestOrigin = new URL(origin ?? referer ?? "").origin;
      } catch {}
      if (
        c.req.header("sec-fetch-site") === "cross-site" ||
        requestOrigin !== new URL(getBaseUrl()).origin
      ) {
        throw new FileError("File mutation denied.", 403);
      }
      if (
        c.req.method === "POST" &&
        c.req.header("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !==
          "multipart/form-data"
      ) {
        throw new FileError(
          "Use multipart/form-data with one file field.",
          415,
        );
      }
    }
    c.set("actor", await requireFileActor());
    await next();
  } catch (error) {
    const failure =
      error instanceof FileError
        ? error
        : new FileError("Storage request failed.", 503);
    return c.json({ ok: false, message: failure.message }, failure.status);
  }
});

fileRoutes.post(
  "*",
  bodyLimit({
    maxSize: MAX_FILE_BYTES + 64 * 1024,
    onError: (c) =>
      c.json({ ok: false, message: "Upload request is too large." }, 413),
  }),
);

async function parseUpload(c: Context) {
  let form: FormData;
  try {
    form = await c.req.formData();
  } catch {
    throw new FileError("Invalid multipart upload.", 400);
  }
  const values = [...form.entries()];
  const file: unknown = values[0]?.[1];
  if (
    values.length !== 1 ||
    values[0][0] !== "file" ||
    !(file instanceof File)
  ) {
    throw new FileError("Provide exactly one file field.", 400);
  }
  return file;
}

fileRoutes.post("/", async (c) =>
  c.json(
    {
      ok: true,
      data: await uploadFile(c.get("actor"), await parseUpload(c), false),
    },
    201,
  ),
);
fileRoutes.post("/avatar", async (c) =>
  c.json(
    {
      ok: true,
      data: await uploadFile(c.get("actor"), await parseUpload(c), true),
    },
    200,
  ),
);

const download = async (c: Context<FileEnv>, avatar: boolean) => {
  const key = avatar ? "avatar" : validateFileKey(c.req.param("fileKey") ?? "");
  const blob = await readFile(c.get("actor"), key, avatar);
  return new Response(blob, {
    headers: {
      ...headers,
      "Content-Type": blob.type,
      "Content-Length": String(blob.size),
      "Content-Disposition": avatar
        ? "inline"
        : `attachment; filename="${key.split("--").slice(1).join("--")}"`,
    },
  });
};
fileRoutes.get("/avatar", (c) => download(c, true));
fileRoutes.get("/:fileKey", (c) => download(c, false));
fileRoutes.delete("/avatar", async (c) => {
  await deleteFile(c.get("actor"), "avatar", true);
  return c.json({ ok: true });
});
fileRoutes.delete("/:fileKey", async (c) => {
  await deleteFile(c.get("actor"), c.req.param("fileKey"), false);
  return c.json({ ok: true });
});
