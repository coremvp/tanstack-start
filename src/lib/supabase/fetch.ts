export const SUPABASE_AUTH_REQUEST_TIMEOUT_MS = 10_000;

type Fetch = (...args: Parameters<typeof fetch>) => ReturnType<typeof fetch>;
type FetchWithPreconnect = Fetch & {
  preconnect?: (
    url: string | URL,
    options?: { dns?: boolean; tcp?: boolean; http?: boolean; https?: boolean },
  ) => void;
};

function isSupabaseAuthRequest(input: Parameters<Fetch>[0]): boolean {
  const url =
    typeof input === "string" || input instanceof URL ? input : input.url;
  const pathname = new URL(url).pathname;

  return pathname === "/auth/v1" || pathname.startsWith("/auth/v1/");
}

export function createSupabaseFetch(
  timeoutMs = SUPABASE_AUTH_REQUEST_TIMEOUT_MS,
  fetchImpl: Fetch = (...args) => globalThis.fetch(...args),
): typeof fetch {
  const timedFetch: Fetch = async (input, init) => {
    if (!isSupabaseAuthRequest(input)) {
      return fetchImpl(input, init);
    }

    const timeoutController = new AbortController();
    const timeout = setTimeout(() => {
      const timeoutError = new Error("Supabase request timed out.");
      timeoutError.name = "TimeoutError";
      timeoutController.abort(timeoutError);
    }, timeoutMs);
    const signal = init?.signal
      ? AbortSignal.any([init.signal, timeoutController.signal])
      : timeoutController.signal;

    try {
      return await fetchImpl(input, { ...init, signal });
    } finally {
      clearTimeout(timeout);
    }
  };
  return Object.assign(timedFetch, {
    preconnect: (
      ...args: Parameters<NonNullable<FetchWithPreconnect["preconnect"]>>
    ) => (globalThis.fetch as FetchWithPreconnect).preconnect?.(...args),
  });
}

export const supabaseFetch = createSupabaseFetch();
