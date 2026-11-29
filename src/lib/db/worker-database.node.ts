export function getWorkerDatabaseUrl(): string {
  throw new Error('Worker database binding is unavailable in the Node runtime.');
}
