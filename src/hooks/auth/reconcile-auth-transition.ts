import type { QueryClient } from "@tanstack/react-query";

import { USER_STATUS_QUERY_KEY } from "@/hooks/billing/use-user-status";
import { PROJECT_QUERY_KEY } from "@/hooks/projects/use-projects";

import { AUTH_QUERY_KEY } from "./use-session";

export function reconcileAuthTransition(queryClient: QueryClient) {
  void queryClient.cancelQueries({ queryKey: ["user", "avatar"] });
  queryClient.removeQueries({ queryKey: ["user", "avatar"] });
  void queryClient.cancelQueries({ queryKey: PROJECT_QUERY_KEY });
  queryClient.removeQueries({ queryKey: PROJECT_QUERY_KEY });
  queryClient.removeQueries({ queryKey: AUTH_QUERY_KEY });
  queryClient.removeQueries({ queryKey: USER_STATUS_QUERY_KEY });
}
