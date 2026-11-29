export const FILE_BUCKET = "user-files";
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const FILE_TYPES = ["application/pdf", "image/png", "image/jpeg"];

export class FileError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 401 | 403 | 404 | 413 | 415 | 503,
  ) {
    super(message);
  }
}

export function safeFilename(name: string) {
  return (
    name
      .replace(/[^a-zA-Z0-9._-]/g, "_")
      .replace(/^\.+/, "")
      .slice(0, 100) || "file"
  );
}

export function validateFileKey(key: string) {
  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}--[a-zA-Z0-9_-][a-zA-Z0-9._-]{0,99}$/.test(
      key,
    )
  ) {
    throw new FileError("Invalid file key.", 400);
  }
  return key;
}

export async function validateFile(file: Blob, avatar: boolean) {
  if (!file.size) throw new FileError("Choose a nonempty file.", 400);
  if (file.size > MAX_FILE_BYTES)
    throw new FileError("Files must be 4 MiB or smaller.", 413);
  const types = avatar ? FILE_TYPES.slice(1) : FILE_TYPES;
  if (!types.includes(file.type))
    throw new FileError("Unsupported file type.", 415);
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  const valid =
    file.type === "image/png"
      ? [137, 80, 78, 71, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)
      : file.type === "image/jpeg"
        ? bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
        : [37, 80, 68, 70, 45].every((byte, i) => bytes[i] === byte);
  if (!valid) throw new FileError("File contents do not match its type.", 415);
}
