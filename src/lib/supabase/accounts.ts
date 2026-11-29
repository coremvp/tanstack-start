import { useLoaderData } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';

// The server decides whether accounts work; pages and the session follow it.
export const getAccountsAvailable = createServerFn({ method: 'GET' }).handler(async () => {
  const { hasServerAccounts } = await import('./available.server');
  return hasServerAccounts();
});

export function useAccountsAvailable(): boolean {
  return useLoaderData({ from: '__root__' }) === true;
}
