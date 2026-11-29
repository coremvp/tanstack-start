// Show only the template's own API messages; unknown provider messages fall back to generic copy.
export type AccountErrorKey =
  | "updateFailed"
  | "invalidEmail"
  | "invalidRequest"
  | "mutationDenied"
  | "emailExists"
  | "rateLimited";

export function accountErrorKey(result: unknown): AccountErrorKey {
  if (!result || typeof result !== "object") return "updateFailed";
  const value = result as Record<string, unknown>;
  if (value.error === "invalid_request") return "invalidRequest";
  if (value.error === "account_mutation_denied") return "mutationDenied";
  if (typeof value.redirectPath !== "string") return "updateFailed";
  try {
    const redirect = new URL(value.redirectPath, "http://localhost");
    const description = redirect.searchParams.get("error_description");
    const known: Record<string, AccountErrorKey> = {
      "Invalid email address.": "invalidEmail",
      "A user with this email address has already been registered":
        "emailExists",
      "Email rate limit exceeded": "rateLimited",
      "email rate limit exceeded": "rateLimited",
    };
    return description
      ? (known[description] ?? "updateFailed")
      : "updateFailed";
  } catch {
    return "updateFailed";
  }
}

export function accountSuccessKey(redirectPath: string) {
  try {
    const redirect = new URL(redirectPath, "http://localhost");
    switch (redirect.searchParams.get("status_description")) {
      case "Your name has been updated.":
        return "nameUpdated" as const;
      case "Your email has been updated.":
        return "emailUpdated" as const;
      case "You will need to confirm the update by clicking the links sent to both the old and new email addresses.":
        return "confirmEmail" as const;
      default:
        return "accountUpdated" as const;
    }
  } catch {
    return "accountUpdated" as const;
  }
}

export type PictureMessageKey =
  | "nonempty"
  | "tooLarge"
  | "unsupportedType"
  | "invalidContents"
  | "authenticationRequired"
  | "storageMissing"
  | "notFound"
  | "accessDenied"
  | "storageUnavailable"
  | "loadFailed"
  | "displayFailed"
  | "saveFailed";

export function pictureMessageKey(error: unknown): PictureMessageKey {
  const known: Record<string, PictureMessageKey> = {
    "Choose a nonempty file.": "nonempty",
    "Files must be 4 MiB or smaller.": "tooLarge",
    "Unsupported file type.": "unsupportedType",
    "File contents do not match its type.": "invalidContents",
    "Authentication required.": "authenticationRequired",
    "Storage bucket is missing. Apply the Storage migration.": "storageMissing",
    "File not found.": "notFound",
    "File access denied.": "accessDenied",
    "Storage is unavailable. Check the bucket migration and try again.":
      "storageUnavailable",
    "Storage returned no file.": "storageUnavailable",
    "Unable to load your picture. Try again or check Storage setup.":
      "loadFailed",
    "Unable to display your picture. Choose another image or retry.":
      "displayFailed",
    "Unable to update your picture.": "saveFailed",
  };
  return error instanceof Error
    ? (known[error.message] ?? "saveFailed")
    : "saveFailed";
}
