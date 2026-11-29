import '@tanstack/react-start/server-only';
import { env } from 'cloudflare:workers';

export function getWorkerDatabaseUrl(): string {
  if (!env.HYPERDRIVE?.connectionString) {
    throw new Error('Missing HYPERDRIVE database binding for Cloudflare Workers.');
  }
  return env.HYPERDRIVE.connectionString;
}
