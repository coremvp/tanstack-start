import '@tanstack/react-start/server-only';

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  FILE_BUCKET,
  FileError,
  safeFilename,
  validateFile,
  validateFileKey,
} from "./validation";

export async function requireFileActor() {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || user.is_anonymous)
    throw new FileError("Authentication required.", 401);
  return { storage: supabase.storage.from(FILE_BUCKET), userId: user.id };
}

type Actor = Awaited<ReturnType<typeof requireFileActor>>;

function providerError(error: { code?: string; statusCode?: string }) {
  if (error.code === "NoSuchBucket") {
    throw new FileError(
      "Storage bucket is missing. Apply the Storage migration.",
      503,
    );
  }
  if (
    error.code === "NoSuchKey" ||
    error.code === "not_found" ||
    error.statusCode === "404"
  ) {
    throw new FileError("File not found.", 404);
  }
  if (error.code === "AccessDenied" || error.statusCode === "403") {
    throw new FileError("File access denied.", 403);
  }
  throw new FileError(
    "Storage is unavailable. Check the bucket migration and try again.",
    503,
  );
}

const objectPath = (actor: Actor, key: string, avatar: boolean) =>
  avatar
    ? `${actor.userId}/avatar`
    : `${actor.userId}/files/${validateFileKey(key)}`;

export async function uploadFile(actor: Actor, file: File, avatar: boolean) {
  await validateFile(file, avatar);
  const key = avatar
    ? "avatar"
    : `${crypto.randomUUID()}--${safeFilename(file.name)}`;
  const { error } = await actor.storage.upload(
    objectPath(actor, key, avatar),
    file,
    {
      upsert: avatar,
      contentType: file.type,
      cacheControl: "0",
    },
  );
  if (error) providerError(error);
  return { fileKey: key };
}

export async function readFile(actor: Actor, key: string, avatar: boolean) {
  // A fresh provider request avoids cached bytes when the fixed avatar path is replaced.
  const { data, error } = await actor.storage.download(
    objectPath(actor, key, avatar),
    { cacheNonce: crypto.randomUUID() },
    {
      cache: "no-store",
    },
  );
  if (error) providerError(error);
  if (!data) throw new FileError("Storage returned no file.", 503);
  await validateFile(data, avatar);
  return data;
}

export async function deleteFile(actor: Actor, key: string, avatar: boolean) {
  const path = objectPath(actor, key, avatar);
  const { data, error } = await actor.storage.remove([path]);
  if (error) providerError(error);
  if (!data?.some((object) => object.name === path))
    throw new FileError("File not found.", 404);
}
