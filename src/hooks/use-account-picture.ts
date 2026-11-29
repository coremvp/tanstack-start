"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useState } from "react";
import { validateFile } from "@/services/files/validation";

export const validatePictureSelection = (file: File) =>
  validateFile(file, true);

export async function saveProfilePicture(
  file: File | null,
  fetchImpl: (input: string, init: RequestInit) => Promise<Response> = fetch,
) {
  const body = file ? new FormData() : undefined;
  if (body && file) body.append("file", file);
  const response = await fetchImpl("/api/files/avatar", {
    method: file ? "POST" : "DELETE",
    body,
  });
  const result: unknown = await response.json();
  if (
    !response.ok ||
    !result ||
    typeof result !== "object" ||
    !("ok" in result) ||
    result.ok !== true
  ) {
    throw new Error(
      result &&
      typeof result === "object" &&
      "message" in result &&
      typeof result.message === "string"
        ? result.message
        : "Unable to update your picture.",
    );
  }
  // The server stores these original bytes without transforming them.
  return file;
}

export function useAccountPicture(identity: string, preview = false) {
  const queryClient = useQueryClient();
  const queryKey = ["user", "avatar", identity];
  const picture = useQuery({
    queryKey,
    enabled: !preview,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await fetch("/api/files/avatar", {
        cache: "no-store",
        signal,
      });
      if (!response.ok) {
        await response.body?.cancel();
        if (response.status === 404) return null;
        throw new Error(
          "Unable to load your picture. Try again or check Storage setup.",
        );
      }
      return response.blob();
    },
  });
  const [resource, setResource] = useState<{ blob: Blob; url: string } | null>(
    null,
  );
  const [failedSource, setFailedSource] = useState<string | null>(null);
  useEffect(() => {
    const blob = picture.data;
    const next = blob ? { blob, url: URL.createObjectURL(blob) } : null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- This effect owns an external Blob URL resource and its cleanup.
    setResource(next);
    return () => {
      if (next) URL.revokeObjectURL(next.url);
    };
  }, [picture.data]);
  const source = resource?.blob === picture.data ? resource?.url : undefined;
  const displayFailed = Boolean(source && source === failedSource);
  const onLoadingStatusChange = useCallback(
    (status: string) => {
      if (status === "error" && source) setFailedSource(source);
    },
    [source],
  );
  const mutation = useMutation({
    mutationFn: async (file: File | null) => {
      // Prevent an earlier read from replacing the confirmed mutation's cache value.
      await queryClient.cancelQueries({ queryKey });
      return saveProfilePicture(file);
    },
    onSuccess: (file) => {
      queryClient.setQueryData(queryKey, file);
    },
  });
  return {
    data: picture.data,
    refetch: picture.refetch,
    mutation,
    isError: picture.isError || displayFailed,
    error:
      picture.error ??
      (displayFailed
        ? new Error(
            "Unable to display your picture. Choose another image or retry.",
          )
        : null),
    source: !preview && !picture.isError && !displayFailed ? source : undefined,
    onLoadingStatusChange,
  };
}
