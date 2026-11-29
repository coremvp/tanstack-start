// Only the database binding used by this application is declared here.
declare module 'cloudflare:workers' {
  export const env: { HYPERDRIVE?: { connectionString: string } };
}
