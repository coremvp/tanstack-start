"use client";

import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { useGetUserSession } from "@/hooks/auth/use-session";

export const PROJECT_QUERY_KEY = ["projects"] as const;

export type Project = {
  id: string;
  organizationId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  archivedAt: string | null;
};

type ProjectPage = { data: Project[]; nextCursor: string | null };

export class ProjectApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export async function projectRequest<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(path, {
    ...init,
    cache: "no-store",
    credentials: "same-origin",
    headers: init?.body
      ? { "Content-Type": "application/json", ...init.headers }
      : init?.headers,
  });
  const result = await response.json();
  if (!response.ok || !result.ok) {
    throw new ProjectApiError(
      result.error ?? "project_internal_error",
      result.message ?? "Project request failed.",
    );
  }
  return result;
}

export function useProjects(
  organizationId: string | null,
  archived: boolean,
  cursor: string | null,
) {
  const { data: session, isPending } = useGetUserSession();
  const ownerId = session?.user.id;
  const query = useQuery<ProjectPage>({
    queryKey: [
      ...PROJECT_QUERY_KEY,
      ownerId,
      organizationId,
      "list",
      archived,
      cursor,
    ],
    enabled: Boolean(ownerId && organizationId),
    queryFn: () =>
      projectRequest(
        `/api/projects?organizationId=${organizationId}&archived=${archived}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`,
      ),
  });
  return {
    ...query,
    isPending:
      isPending || (Boolean(ownerId && organizationId) && query.isPending),
    ownerId,
  };
}

export function useProjectOptions(organizationId: string | null) {
  const { data: session } = useGetUserSession();
  const ownerId = session?.user.id;
  const query = useInfiniteQuery({
    queryKey: [...PROJECT_QUERY_KEY, ownerId, organizationId, "selector"],
    enabled: Boolean(ownerId && organizationId),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      projectRequest<ProjectPage>(
        `/api/projects?organizationId=${organizationId}&archived=false${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ""}`,
      ),
    getNextPageParam: (lastPage) => lastPage.nextCursor ?? undefined,
  });
  return {
    ...query,
    projects: query.data?.pages.flatMap((page) => page.data) ?? [],
  };
}

export function useProject(projectId: string | null) {
  const { data: session, isPending } = useGetUserSession();
  const ownerId = session?.user.id;
  const query = useQuery<{ data: Project }>({
    queryKey: [...PROJECT_QUERY_KEY, ownerId, "detail", projectId],
    enabled: Boolean(ownerId && projectId),
    retry: false,
    queryFn: () =>
      projectRequest(`/api/projects/${encodeURIComponent(projectId!)}`),
  });
  return {
    ...query,
    isPending: isPending || (Boolean(ownerId && projectId) && query.isPending),
    ownerId,
  };
}

export function useProjectMutation() {
  const queryClient = useQueryClient();
  const { data: session } = useGetUserSession();
  return useMutation({
    mutationFn: async ({
      projectId,
      body,
    }: {
      projectId?: string;
      body: object;
    }) =>
      projectRequest<{ data: Project }>(
        projectId
          ? `/api/projects/${encodeURIComponent(projectId)}`
          : "/api/projects",
        {
          method: projectId ? "PATCH" : "POST",
          body: JSON.stringify(body),
        },
      ),
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: [...PROJECT_QUERY_KEY, session?.user.id],
      });
    },
  });
}
