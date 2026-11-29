import type { AuthBaseResult } from "@/services/auth";

export function getAuthErrorMessage(
  result: Pick<AuthBaseResult, "redirectPath">,
  fallback: string,
) {
  try {
    const redirect = new URL(result.redirectPath, "http://localhost");
    return (
      redirect.searchParams.get("error_description") ??
      redirect.searchParams.get("error") ??
      fallback
    );
  } catch {
    return fallback;
  }
}
