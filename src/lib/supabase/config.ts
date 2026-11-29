export const ACCOUNTS_UNAVAILABLE = "Connect your database to enable accounts.";

export const hasSupabaseConfig = (url: string | undefined, key: string | undefined) => Boolean(url?.trim() && key?.trim());

export const hasBrowserSupabaseConfig = () => hasSupabaseConfig(import.meta.env.NEXT_PUBLIC_SUPABASE_URL, import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);

export const hasServerSupabaseConfig = () => hasSupabaseConfig(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
