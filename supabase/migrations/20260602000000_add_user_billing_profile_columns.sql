/**
 * Add billing profile columns expected by the runtime user model.
 *
 * Older Supabase projects may have the base `users` table without these JSONB
 * columns, while the current webhook/user repository upserts through the full
 * Drizzle model shape.
 */

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS billing_address JSONB,
  ADD COLUMN IF NOT EXISTS payment_method JSONB;
