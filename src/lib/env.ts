export function getBaseUrl(): string {
  if (import.meta.env.NEXT_PUBLIC_APP_URL) {
    return import.meta.env.NEXT_PUBLIC_APP_URL;
  }
  if (import.meta.env.NEXT_PUBLIC_SITE_URL) {
    return import.meta.env.NEXT_PUBLIC_SITE_URL;
  }
  if (typeof window === 'undefined' && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}
